<?php
/**
 * GameKit — what safety_filter() (safety.php) turns into ***, in the nine languages of the games. Lower case, no accents
 * (but ñ stays). Every language is looked for in every game: so a word that is ordinary in one of them is left out even
 * when it is an insult in another ("con", "bite", "negro", "pede", "fica", "retard", "dick"…).
 *   words:  the whole word;   stems: how the word begins;   inside: anywhere, for writing without spaces.
 */
return [
    'words' => [
        // English
        'shit', 'shits', 'shitty', 'shithead', 'bullshit', 'slut', 'sluts', 'whore', 'whores', 'twat', 'twats', 'wanker', 'wankers', 'retarded', 'dickhead', 'dickheads', 'kys', 'dildo', 'blowjob', 'porn', 'rapist', 'idiot', 'idiots', 'moron', 'morons', 'imbecile', 'imbeciles', 'cretin', 'cretins',
        // Italian
        'merda', 'merde', 'merdoso', 'merdosa', 'troia', 'troie', 'zoccola', 'zoccole', 'puttana', 'puttane', 'puttanella', 'frocio', 'froci', 'frocia', 'ricchione', 'ricchioni', 'minchia', 'minchione', 'testadicazzo', 'mongoloide', 'ucciditi', 'ammazzati', 'idiota', 'idioti', 'cretino', 'cretina', 'cretini', 'cretine', 'imbecille', 'imbecilli',
        // Spanish
        'mierda', 'puta', 'putas', 'puto', 'putos', 'coño', 'cabron', 'cabrona', 'cabrones', 'gilipollas', 'hijoputa', 'hijodeputa', 'maricon', 'maricones', 'idiotas', 'imbecil',
        // French
        'putain', 'pute', 'putes', 'salope', 'salopes', 'salaud', 'connard', 'connards', 'connasse', 'connasses', 'batard', 'batards', 'niquer', 'ntm', 'fdp', 'idiote', 'idiotes', 'abruti', 'abrutis',
        // German
        'arschloch', 'arschlocher', 'fick', 'ficken', 'ficker', 'fickt', 'fickdich', 'hure', 'huren', 'hurensohn', 'hurensohne', 'wichser', 'schlampe', 'schlampen', 'fotze', 'fotzen', 'missgeburt', 'schwuchtel', 'schwuchteln', 'idioten', 'vollidiot', 'vollidioten', 'trottel',
        // Portuguese
        'caralho', 'porra', 'foder', 'foda', 'fodase', 'buceta', 'cuzao', 'viado', 'viados', 'vagabunda', 'filhodaputa', 'imbecis', 'otario', 'otarios',
        // Russian
        'сука', 'суки', 'сучка', 'мудак', 'мудаки', 'гандон', 'шлюха', 'шлюхи', 'залупа', 'идиот', 'идиотка', 'идиоты', 'дебил', 'дебилы', 'придурок',
        // Arabic
        'شرموطة', 'شرموط', 'قحبة', 'منيوك', 'متناك', 'كسمك', 'كسامك', 'عرص', 'لوطي',
    ],
    'stems' => [
        'fuck', 'motherfuck', 'bitch', 'cunt', 'asshole', 'arsehole', 'nigger', 'nigga', 'faggot', 'bastard',
        'cazz', 'stronz', 'coglion', 'vaffancul', 'fancul',
        'pendej', 'chinga', 'encul', 'scheiss', 'arrombad',
        'хуй', 'хуе', 'хуя', 'пизд', 'бляд', 'блят', 'пидор', 'пидар', 'ебан', 'ебат', 'ебал', 'ебуч', 'уеб', 'заеб',
    ],
    'inside' => ['操你', '草你', '草泥马', '傻逼', '傻屄', '煞笔', '他妈的', '你妈逼', '肏', '婊子', '贱人', '鸡巴', '白痴', '蠢货'],
];
