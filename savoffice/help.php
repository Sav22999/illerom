<?php
/**
 * SavOffice — the guides (/savoffice/help/ and /savoffice/help/<topic>/), in English. For now one guide: SavDrive as a drive
 * of the computer through WebDAV (savdrive/dav/), on macOS, Windows, the main file managers of Linux and the terminal.
 * Needs what index.php sets ($helpTopics, $topic, $L, $h, $lang, $it).
 */
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) { http_response_code(404); return; } // a part of index.php, not a page

$dav = 'https://www.illerom.eu/savdrive/dav/SavDrive/';
$davs = 'davs://www.illerom.eu/savdrive/dav/SavDrive/';
$webdavs = 'webdavs://www.illerom.eu/savdrive/dav/SavDrive/';
$settings = '/savdrive/#/settings/finder';
$k = fn(string $s): string => '<kbd>' . $h($s) . '</kbd>';
$c = fn(string $s): string => '<code>' . $h($s) . '</code>';
$q = $it ? '?lang=it' : '';
?>
    <style>
        .hp { max-width: 820px; }
        .hp h2 { scroll-margin-top: 5rem; }
        .hp ol.steps { counter-reset: st; list-style: none; padding: 0; display: grid; gap: .7rem; }
        .hp ol.steps > li { counter-increment: st; position: relative; padding-left: 2.6rem; line-height: 1.6; }
        .hp ol.steps > li::before { content: counter(st); position: absolute; left: 0; top: .05rem; width: 1.75rem; height: 1.75rem; border-radius: 50%;
            display: grid; place-items: center; font-weight: 700; font-size: .9rem; background: color-mix(in oklab, var(--sav-color-primary, #646af9) 18%, transparent); color: var(--sav-color-primary, #646af9); }
        .hp code, .hp kbd { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .88em; padding: .1em .35em; border-radius: 6px; background: color-mix(in oklab, currentColor 9%, transparent); word-break: break-all; }
        .hp pre { overflow-x: auto; padding: .8rem 1rem; border-radius: 12px; background: color-mix(in oklab, currentColor 8%, transparent); font-size: .88rem; line-height: 1.5; }
        .hp .toc { display: flex; flex-wrap: wrap; gap: .4rem; margin: 1rem 0 1.4rem; }
        .hp .note { border-left: 3px solid var(--sav-color-primary, #646af9); padding: .2rem 0 .2rem 1rem; margin: 1rem 0; }
        .hp .glist { display: grid; gap: .8rem; padding: 0; list-style: none; }
        .hp .glist a { display: block; padding: 1rem 1.2rem; border-radius: 14px; border: 1px solid color-mix(in oklab, currentColor 14%, transparent); text-decoration: none; color: inherit; }
        .hp .glist a:hover { border-color: var(--sav-color-primary, #646af9); }
        .hp .glist small { display: block; opacity: .75; margin-top: .2rem; }
    </style>
<?php if (!$topic): ?>
    <section class="wrap sthero">
        <p class="eyebrow"><img src="/savoffice/icons/favicon.svg" alt="" width="22" height="22"><?= $L('Guide', 'Help') ?></p>
        <h1><?= $it ? 'Le guide di <em>SavOffice</em>' : 'Guides to <em>SavOffice</em>' ?></h1>
        <p class="lead"><?= $L('Passo per passo, per fare di più con le app. Le guide sono in inglese.', 'Step by step, to do more with the apps.') ?></p>
    </section>
    <section class="wrap lgpage hp">
        <ul class="glist">
            <?php foreach ($helpTopics as $slug => [$title, $text]): ?>
                <li><a href="/savoffice/help/<?= $slug ?>/<?= $q ?>"><b><?= $h($title) ?></b><small><?= $h($text) ?></small></a></li>
            <?php endforeach; ?>
        </ul>
    </section>
<?php else: ?>
    <section class="wrap sthero">
        <p class="eyebrow"><img src="/savdrive/icons/favicon.svg" alt="" width="22" height="22"><a href="/savoffice/help/<?= $q ?>"><?= $L('Guide', 'Help') ?></a> · SavDrive</p>
        <h1>SavDrive in <em>Finder</em>, File Explorer and Linux</h1>
        <p class="lead">Open My drive of SavDrive as a drive of your computer, next to your own folders: open, save, copy and move files with the apps you already use. It works through WebDAV, a standard that macOS, Windows and Linux understand without anything to install.</p>
    </section>

    <section class="wrap lgpage hp">
        <?php if ($it): ?><p class="note">Questa guida è in inglese. In SavDrive, Impostazioni › Finder e altre app ha gli stessi passi in breve, in italiano.</p><?php endif; ?>
        <nav class="toc" aria-label="On this page">
            <sav-button size="sm" appearance="outline" variant="neutral" href="#before">Before you start</sav-button>
            <sav-button size="sm" appearance="outline" variant="neutral" href="#mac">Mac (Finder)</sav-button>
            <sav-button size="sm" appearance="outline" variant="neutral" href="#windows">Windows (File Explorer)</sav-button>
            <sav-button size="sm" appearance="outline" variant="neutral" href="#gnome">Ubuntu, Fedora, GNOME</sav-button>
            <sav-button size="sm" appearance="outline" variant="neutral" href="#kde">KDE (Dolphin)</sav-button>
            <sav-button size="sm" appearance="outline" variant="neutral" href="#others">Mint, Xfce, MATE</sav-button>
            <sav-button size="sm" appearance="outline" variant="neutral" href="#terminal">Terminal (davfs2)</sav-button>
            <sav-button size="sm" appearance="outline" variant="neutral" href="#phones">Phones</sav-button>
            <sav-button size="sm" appearance="outline" variant="neutral" href="#questions">Questions</sav-button>
        </nav>

        <h2 id="before">Before you start: a password for the device</h2>
        <p>Your computer does not use the password of your account: each device gets a password of its own, which you can revoke at any time without touching the others.</p>
        <ol class="steps">
            <li>Open <a href="<?= $settings ?>">SavDrive › Settings › Finder and other apps</a> (sign in if asked).</li>
            <li>Press <b>New password</b>, give it the name of the device (for example “Work laptop”) and confirm.</li>
            <li>Copy the password that appears: it is shown <b>only once</b>. If you lose it, revoke it and make a new one.</li>
            <li>Keep the page open: it also shows the <b>address</b> and the <b>user name</b> (your email) used below. The address is <?= $c($dav) ?></li>
        </ol>
        <p class="note">Shared folders and the Vault are not part of the drive: the Vault is encrypted in your browser and can only be opened there. Files you delete go to the trash of SavDrive, where you can restore them.</p>

        <h2 id="mac">Mac: Finder</h2>
        <h3>With SavOffice for Mac (the quickest)</h3>
        <ol class="steps">
            <li>Open SavDrive in SavOffice for Mac, then <b>Settings › Finder and other apps</b>.</li>
            <li>Press <b>Show in Finder</b>. The first time, a password for this Mac is made and kept in its keychain: nothing to copy.</li>
            <li>SavDrive opens in Finder and stays under <b>Locations</b> in the sidebar.</li>
        </ol>
        <h3>By hand (any Mac)</h3>
        <ol class="steps">
            <li>In Finder, choose <b>Go › Connect to Server…</b> (<?= $k('⌘') ?> <?= $k('K') ?>).</li>
            <li>Paste the address <?= $c($dav) ?> and press <b>Connect</b>. Press the <b>+</b> to keep it among the favourite servers.</li>
            <li>Choose <b>Registered User</b>, type your email as the name and the password of the device, tick <b>Remember this password in my keychain</b> and press <b>Connect</b>.</li>
            <li>SavDrive appears in Finder, under <b>Locations</b>, and on the desktop if external disks are shown there.</li>
            <li>To have it every time you sign in: <b>System Settings › General › Login Items</b>, press <b>+</b> under “Open at Login” and choose the SavDrive drive.</li>
        </ol>
        <p>To disconnect, press the eject button next to SavDrive in the sidebar of Finder.</p>

        <h2 id="windows">Windows: File Explorer</h2>
        <ol class="steps">
            <li>Open <b>File Explorer</b> (<?= $k('Win') ?> <?= $k('E') ?>) and choose <b>This PC</b> in the sidebar.</li>
            <li>Windows 11: press <b>…</b> (See more) in the toolbar, then <b>Map network drive</b>. Windows 10: <b>Computer › Map network drive</b>.</li>
            <li>Choose a letter for the drive (for example <b>S:</b>), paste the address <?= $c($dav) ?> as the folder, tick <b>Reconnect at sign-in</b> and <b>Connect using different credentials</b>, then press <b>Finish</b>.</li>
            <li>Type your email as the user name and the password of the device, tick <b>Remember my credentials</b> and press <b>OK</b>.</li>
            <li>SavDrive opens, and stays under <b>This PC</b> with its letter.</li>
        </ol>
        <p class="note"><b>Files larger than 50 MB:</b> Windows refuses them on any WebDAV drive unless you raise its limit. In <b>Registry Editor</b>, open <?= $c('HKEY_LOCAL_MACHINE\SYSTEM\CurrentControlSet\Services\WebClient\Parameters') ?>, set <?= $c('FileSizeLimitInBytes') ?> to <?= $c('4294967295') ?> (decimal, the largest allowed: about 4 GB), then restart the computer. If the drive cannot be added at all, check in <b>Services</b> that <b>WebClient</b> is running and set to start automatically.</p>
        <p>To disconnect, right-click the drive under This PC and choose <b>Disconnect</b>.</p>

        <h2 id="gnome">Linux: GNOME Files (Ubuntu, Fedora Workstation, Debian, Arch with GNOME)</h2>
        <ol class="steps">
            <li>Open <b>Files</b> (Nautilus).</li>
            <li>Press <?= $k('Ctrl') ?> <?= $k('L') ?> to type an address, paste <?= $c($davs) ?> (with <b>davs://</b> in place of https://) and press <?= $k('Enter') ?>. The same field is under <b>Other Locations</b> (older versions) or <b>Network</b> (newer ones), at the bottom: <b>Connect to Server</b>.</li>
            <li>Type your email as the user name and the password of the device, choose <b>Remember forever</b> and press <b>Connect</b>.</li>
            <li>SavDrive opens and appears in the sidebar. To keep it there, press <?= $k('Ctrl') ?> <?= $k('D') ?> (or drag it among the bookmarks).</li>
        </ol>
        <p>If the address is not understood, the WebDAV part of GVfs is missing: <?= $c('sudo apt install gvfs-backends') ?> on Ubuntu and Debian, <?= $c('sudo dnf install gvfs') ?> on Fedora, <?= $c('sudo pacman -S gvfs') ?> on Arch, then sign out and in again.</p>

        <h2 id="kde">Linux: KDE Plasma, Dolphin (Kubuntu, KDE neon, Fedora KDE, openSUSE, Arch with Plasma)</h2>
        <ol class="steps">
            <li>Open <b>Dolphin</b>.</li>
            <li>Press <?= $k('Ctrl') ?> <?= $k('L') ?>, paste <?= $c($webdavs) ?> (with <b>webdavs://</b> in place of https://) and press <?= $k('Enter') ?>.</li>
            <li>Type your email and the password of the device, tick <b>Remember password</b> (it goes into KWallet) and press <b>OK</b>.</li>
            <li>To keep SavDrive in the sidebar: right-click an empty spot of the folder and choose <b>Add to Places</b>.</li>
        </ol>
        <p>Or with the wizard: <b>Network › Add Network Folder</b>, choose <b>WebDAV</b>, then name <b>SavDrive</b>, user your email, server <?= $c('www.illerom.eu') ?>, port <?= $c('443') ?>, folder <?= $c('/savdrive/dav/SavDrive/') ?>, and tick <b>Use encryption</b>.</p>

        <h2 id="others">Linux: Nemo (Linux Mint), Thunar (Xfce, Xubuntu), Caja (MATE)</h2>
        <ol class="steps">
            <li>Open the file manager and press <?= $k('Ctrl') ?> <?= $k('L') ?>.</li>
            <li>Paste <?= $c($davs) ?> and press <?= $k('Enter') ?>. In Nemo and Caja there is also <b>File › Connect to Server…</b>: type <b>Secure WebDAV (HTTPS)</b>, server <?= $c('www.illerom.eu') ?>, folder <?= $c('/savdrive/dav/SavDrive/') ?>.</li>
            <li>Type your email and the password of the device, choose to remember it and connect.</li>
            <li>Add it to the bookmarks of the sidebar (<?= $k('Ctrl') ?> <?= $k('D') ?>) to find it again.</li>
        </ol>
        <p>These file managers use GVfs too: if <b>davs://</b> is not understood, install it as written for GNOME above (on Xfce also <?= $c('gvfs') ?> itself).</p>

        <h2 id="terminal">Linux: from the terminal, any distribution (davfs2)</h2>
        <p>To have SavDrive as a folder of the system, for every program and script:</p>
<pre>sudo apt install davfs2          # Ubuntu, Debian, Mint  (Fedora: sudo dnf install davfs2 · Arch: sudo pacman -S davfs2)
mkdir -p ~/SavDrive
sudo mount -t davfs <?= $h($dav) ?> ~/SavDrive -o uid=$(id -u),gid=$(id -g)</pre>
        <p>It asks for your email and the password of the device. To disconnect: <?= $c('sudo umount ~/SavDrive') ?>. To avoid typing them, add the line <?= $c($dav . ' your@email the-password') ?> to <?= $c('/etc/davfs2/secrets') ?> (readable only by root).</p>

        <h2 id="phones">Phones and tablets</h2>
        <p>On Android, file apps that support WebDAV can open SavDrive with the same address, email and password: for example <b>Material Files</b> (free and open source): <b>Add storage › WebDAV</b>, with <?= $c('www.illerom.eu') ?> as the host, <b>HTTPS</b>, and <?= $c('/savdrive/dav/SavDrive/') ?> as the path. On iPhone and iPad the Files app does not speak WebDAV by itself: a file app that does can be added to it as a location. On any phone, SavDrive itself (installed from the browser) is always there too.</p>

        <h2 id="questions">Questions</h2>
        <h3>It says the password is wrong</h3>
        <p>The user name is your email, the password is one made in <a href="<?= $settings ?>">Finder and other apps</a>, never the password of your account. A revoked password stops working at once. After too many wrong attempts SavDrive waits a few minutes before accepting new ones.</p>
        <h3>Is it a copy of my files?</h3>
        <p>No: it is SavDrive itself, through the internet. Nothing is kept on the computer, so it needs a connection, and a change made there is in SavDrive at once (and the other way round). Large files take the time of the upload.</p>
        <h3>Where are the hidden files of Finder (.DS_Store, ._name)?</h3>
        <p>Kept apart, for the computer that writes them: they never appear in SavDrive and do not count in your space.</p>
        <h3>The drive is full</h3>
        <p>When there is no room left, copying stops with an error. Free some space in SavDrive (empty its trash too) or see the space of your account in <a href="/savdrive/#/settings">SavDrive › Settings › Space</a>.</p>
    </section>
<?php endif; ?>
