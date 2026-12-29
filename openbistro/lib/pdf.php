<?php
/**
 * OpenBistro — a small writer of PDF files, for the bill sent by email: one page as narrow as the paper of a receipt and as
 * long as it needs, with text, lines and two weights of Roboto (lib/fonts). Of each font only the letters used go in the
 * file, so a bill weighs about 20 KB; the text can be selected and searched.
 */

declare(strict_types=1);

/** A TrueType font: how wide its letters are, and a copy with only some of them. */
final class PdfFont
{
    private string $d;
    private array $at = [];      // table => [offset, length]
    private array $map = [];     // code point => glyph
    private array $loca = [];
    private array $advance = [];
    private int $glyphs;
    public int $units;
    public array $box;
    public int $up;
    public int $down;
    public array $used = [0 => 0]; // glyph => code point

    public function __construct(string $file)
    {
        $this->d = (string)file_get_contents($file);
        for ($i = 0, $n = $this->u16(4); $i < $n; $i++) {
            $p = 12 + $i * 16;
            $this->at[substr($this->d, $p, 4)] = [$this->u32($p + 8), $this->u32($p + 12)];
        }
        $head = $this->at['head'][0];
        $this->units = $this->u16($head + 18);
        $this->box = array_map(fn($k) => $this->i16($head + 36 + $k * 2), range(0, 3));
        $long = $this->u16($head + 50);
        $this->up = $this->i16($this->at['hhea'][0] + 4);
        $this->down = $this->i16($this->at['hhea'][0] + 6);
        $this->glyphs = $this->u16($this->at['maxp'][0] + 4);
        $metrics = $this->u16($this->at['hhea'][0] + 34);
        for ($g = 0; $g < $this->glyphs; $g++) $this->advance[$g] = $this->u16($this->at['hmtx'][0] + min($g, $metrics - 1) * 4);
        for ($g = 0; $g <= $this->glyphs; $g++) $this->loca[$g] = $long ? $this->u32($this->at['loca'][0] + $g * 4) : $this->u16($this->at['loca'][0] + $g * 2) * 2;
        $this->letters();
    }

    private function u16(int $p): int
    {
        return (ord($this->d[$p]) << 8) | ord($this->d[$p + 1]);
    }

    private function i16(int $p): int
    {
        $v = $this->u16($p);
        return $v > 32767 ? $v - 65536 : $v;
    }

    private function u32(int $p): int
    {
        return ($this->u16($p) << 16) | $this->u16($p + 2);
    }

    /** The cmap table in its format 4, which every font has for the letters of the alphabets. */
    private function letters(): void
    {
        $c = $this->at['cmap'][0];
        for ($i = 0, $n = $this->u16($c + 2); $i < $n; $i++) {
            $p = $c + $this->u32($c + 4 + $i * 8 + 4);
            if ($this->u16($p) !== 4) continue;
            $k = intdiv($this->u16($p + 6), 2);
            for ($s = 0; $s < $k; $s++) {
                $end = $this->u16($p + 14 + $s * 2);
                $start = $this->u16($p + 16 + ($k + $s) * 2);
                $delta = $this->u16($p + 16 + (2 * $k + $s) * 2);
                $r = $p + 16 + (3 * $k + $s) * 2;
                $range = $this->u16($r);
                for ($x = $start; $x <= $end && $x < 0xFFFF; $x++) {
                    $g = $range === 0 ? $x : $this->u16($r + $range + ($x - $start) * 2);
                    if ($g) $this->map[$x] ??= ($g + $delta) & 0xFFFF;
                }
            }
            return;
        }
    }

    public function has(string $letter): bool
    {
        return isset($this->map[mb_ord($letter)]);
    }

    /** The glyphs of a text. A letter that is not in the font is a question mark. */
    private function glyphsOf(string $s): array
    {
        return array_map(fn($l) => [$this->map[mb_ord($l)] ?? $this->map[63], mb_ord($l)], $s === '' ? [] : mb_str_split($s));
    }

    public function width(string $s, float $size): float
    {
        return array_sum(array_map(fn($g) => $this->advance[$g[0]], $this->glyphsOf($s))) * $size / $this->units;
    }

    /** The text as it is written in the page, and its letters noted down for the copy of the font. */
    public function hex(string $s): string
    {
        $o = '';
        foreach ($this->glyphsOf($s) as [$g, $code]) {
            $this->used[$g] ??= $code;
            $o .= sprintf('%04X', $g);
        }
        return $o;
    }

    public function widths(): string
    {
        ksort($this->used);
        return implode(' ', array_map(fn($g) => $g . ' [' . round($this->advance[$g] * 1000 / $this->units) . ']', array_keys($this->used)));
    }

    /** The font with the same numbers for its glyphs, and only the drawings of those in use. */
    public function subset(): string
    {
        $glyf = $this->at['glyf'][0];
        $keep = array_keys($this->used);
        for ($i = 0; $i < count($keep); $i++) { // an accented letter is made of others: they are needed too
            $g = $keep[$i];
            if ($this->loca[$g + 1] <= $this->loca[$g] || $this->i16($glyf + $this->loca[$g]) >= 0) continue;
            $p = $glyf + $this->loca[$g] + 10;
            do {
                $flags = $this->u16($p);
                $part = $this->u16($p + 2);
                if (!in_array($part, $keep, true)) $keep[] = $part;
                $p += 4 + ($flags & 1 ? 4 : 2) + ($flags & 8 ? 2 : ($flags & 64 ? 4 : ($flags & 128 ? 8 : 0)));
            } while ($flags & 32);
        }
        $keep = array_flip($keep);
        $data = '';
        $loca = '';
        for ($g = 0; $g < $this->glyphs; $g++) {
            $loca .= pack('N', strlen($data));
            if (isset($keep[$g])) $data .= substr($this->d, $glyf + $this->loca[$g], $this->loca[$g + 1] - $this->loca[$g]);
            $data .= str_repeat("\0", -strlen($data) & 3);
        }
        $tables = ['glyf' => $data, 'loca' => $loca . pack('N', strlen($data))];
        foreach (['cvt ', 'fpgm', 'head', 'hhea', 'hmtx', 'maxp', 'prep'] as $k) if (isset($this->at[$k])) $tables[$k] = substr($this->d, ...$this->at[$k]);
        $tables['head'] = substr_replace(substr_replace($tables['head'], pack('N', 0), 8, 4), pack('n', 1), 50, 2);
        ksort($tables);
        $n = count($tables);
        $power = (int)floor(log($n, 2));
        $o = pack('Nnnnn', 0x00010000, $n, 16 * 2 ** $power, $power, 16 * ($n - 2 ** $power));
        $body = '';
        foreach ($tables as $k => $t) {
            $full = $t . str_repeat("\0", -strlen($t) & 3);
            $sum = array_sum((array)unpack('N*', $full)) & 0xFFFFFFFF;
            $o .= $k . pack('NNN', $sum, 12 + 16 * $n + strlen($body), strlen($t));
            $body .= $full;
        }
        return $o . $body;
    }
}

/** The page: each call writes under what is already there. Measures are in points, 72 for an inch. */
final class PdfSlip
{
    private const MM = 72 / 25.4;
    private array $fonts;
    private string $ink = '';
    private float $y = 0;
    private float $w;
    private float $side;

    public function __construct(private string $title, private string $lang, float $mm = 80)
    {
        $this->fonts = ['R' => new PdfFont(__DIR__ . '/fonts/Roboto-Regular.ttf'), 'B' => new PdfFont(__DIR__ . '/fonts/Roboto-Medium.ttf')];
        $this->w = $mm * self::MM;
        $this->side = 5 * self::MM;
        $this->y = 6 * self::MM;
    }

    /** Alphabets that are not in the font are written in Latin letters, when PHP knows how. */
    private function clean(string $s): string
    {
        $odd = fn(string $x) => (bool)array_filter($x === '' ? [] : mb_str_split($x), fn($l) => !$this->fonts['R']->has($l));
        if ($odd($s) && class_exists('Transliterator') && ($t = Transliterator::create('Any-Latin'))) $s = implode('', array_map(fn($w) => $odd($w) ? (string)$t->transliterate($w) : $w, preg_split('/(\s+)/u', $s, -1, PREG_SPLIT_DELIM_CAPTURE) ?: [$s]));
        return $s;
    }

    /** Whether the font can write this. */
    public function has(string $s): bool
    {
        foreach (mb_str_split($s) as $l) if (!$this->fonts['R']->has($l)) return false;
        return true;
    }

    /** The lines a text needs to stay within a width; a word longer than that is cut. */
    private function wrap(string $s, string $font, float $size, float $max): array
    {
        $lines = [];
        $line = '';
        foreach (preg_split('/ +/', trim($s)) ?: [] as $word) {
            $try = $line === '' ? $word : "$line $word";
            if ($this->fonts[$font]->width($try, $size) <= $max) {
                $line = $try;
                continue;
            }
            if ($line !== '') $lines[] = $line;
            while ($this->fonts[$font]->width($word, $size) > $max && mb_strlen($word) > 1) {
                for ($n = mb_strlen($word) - 1; $n > 1 && $this->fonts[$font]->width(mb_substr($word, 0, $n), $size) > $max; $n--) ;
                $lines[] = mb_substr($word, 0, $n);
                $word = mb_substr($word, $n);
            }
            $line = $word;
        }
        return [...$lines, $line];
    }

    private function put(string $s, string $font, float $size, float $x): void
    {
        $this->ink .= sprintf("BT /%s %.2F Tf %.2F %.2F Td <%s> Tj ET\n", $font, $size, $x, -$this->y - $size, $this->fonts[$font]->hex($s));
    }

    public function text(string $s, string $align = 'left', float $size = 10, string $font = 'R', float $indent = 0): void
    {
        foreach ($this->wrap($this->clean($s), $font, $size, $this->w - 2 * $this->side - $indent) as $line) {
            $this->put($line, $font, $size, $align === 'center' ? ($this->w - $this->fonts[$font]->width($line, $size)) / 2 : $this->side + $indent);
            $this->y += $size * 1.32;
        }
    }

    /** A name on the left, an amount on the right. */
    public function row(string $s, string $amount, float $size = 10, string $font = 'R'): void
    {
        $right = $this->fonts[$font]->width($amount, $size);
        foreach ($this->wrap($this->clean($s), $font, $size, $this->w - 2 * $this->side - $right - 8) as $i => $line) {
            if (!$i) $this->put($amount, $font, $size, $this->w - $this->side - $right);
            $this->put($line, $font, $size, $this->side);
            $this->y += $size * 1.32;
        }
    }

    public function line(): void
    {
        $this->y += 6;
        $this->ink .= sprintf("q .7 w [2.4 2] 0 d %.2F %.2F m %.2F %.2F l S Q\n", $this->side, -$this->y, $this->w - $this->side, -$this->y);
        $this->y += 5;
    }

    public function space(float $points): void
    {
        $this->y += $points;
    }

    public function pdf(): string
    {
        $h = $this->y + 6 * self::MM;
        $utf16 = fn(string $s) => '<FEFF' . strtoupper(bin2hex(mb_convert_encoding($s, 'UTF-16BE', 'UTF-8'))) . '>';
        $stream = fn(string $s, string $more = '') => '<< /Length ' . strlen($z = (string)gzcompress($s, 9)) . " /Filter /FlateDecode$more >>\nstream\n$z\nendstream";
        $o = [
            1 => '<< /Type /Catalog /Pages 2 0 R /Lang (' . $this->lang . ') /ViewerPreferences << /DisplayDocTitle true >> >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            sprintf('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.2F %.2F] /Resources << /Font << /R 6 0 R /B 11 0 R >> >> /Contents 4 0 R >>', $this->w, $h),
            $stream(sprintf("1 0 0 1 0 %.2F cm\n", $h) . $this->ink),
            '<< /Title ' . $utf16($this->title) . ' /Producer (OpenBistro) /CreationDate (D:' . gmdate('YmdHis') . 'Z) >>',
        ];
        foreach (['R' => 'Roboto-Regular', 'B' => 'Roboto-Medium'] as $k => $name) {
            $f = $this->fonts[$k];
            $file = $f->subset();
            $n = count($o) + 1;
            $name = 'OBSLIP+' . $name;
            $per = fn(int $v) => (int)round($v * 1000 / $f->units);
            $o[$n] = "<< /Type /Font /Subtype /Type0 /BaseFont /$name /Encoding /Identity-H /DescendantFonts [" . ($n + 1) . ' 0 R] /ToUnicode ' . ($n + 4) . ' 0 R >>';
            $o[$n + 1] = "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /$name /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /CIDToGIDMap /Identity /FontDescriptor " . ($n + 2) . ' 0 R /W [' . $f->widths() . '] >>';
            $o[$n + 2] = "<< /Type /FontDescriptor /FontName /$name /Flags 4 /FontBBox [" . implode(' ', array_map($per, $f->box)) . '] /ItalicAngle 0 /Ascent ' . $per($f->up) . ' /Descent ' . $per($f->down) . ' /CapHeight 711 /StemV ' . ($k === 'B' ? 110 : 80) . ' /FontFile2 ' . ($n + 3) . ' 0 R >>';
            $o[$n + 3] = $stream($file, ' /Length1 ' . strlen($file));
            $pairs = [];
            foreach ($f->used as $g => $code) if ($g) $pairs[] = sprintf('<%04X> <%s>', $g, strtoupper(bin2hex(mb_convert_encoding(mb_chr($code), 'UTF-16BE', 'UTF-8'))));
            $o[$n + 4] = $stream("/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n"
                . implode('', array_map(fn($part) => count($part) . " beginbfchar\n" . implode("\n", $part) . "\nendbfchar\n", array_chunk($pairs, 100))) . "endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend");
        }
        $pdf = "%PDF-1.5\n%\xE2\xE3\xCF\xD3\n";
        $at = [];
        foreach ($o as $n => $x) {
            $at[] = strlen($pdf);
            $pdf .= "$n 0 obj\n$x\nendobj\n";
        }
        $start = strlen($pdf);
        $pdf .= 'xref' . "\n0 " . (count($o) + 1) . "\n0000000000 65535 f \n" . implode('', array_map(fn($p) => sprintf("%010d 00000 n \n", $p), $at));
        return $pdf . 'trailer << /Size ' . (count($o) + 1) . " /Root 1 0 R /Info 5 0 R >>\nstartxref\n$start\n%%EOF\n";
    }
}
