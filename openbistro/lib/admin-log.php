<?php
/**
 * The log of the administrators: every admin.* route that changes something (POST) and succeeds is written in the
 * admin_log table, the same one the games keep, so that it can be read here and in the admin area of Illerom (/admin/,
 * Log). require_user() names who is acting (admin_log_actor), the router asks for the watch (admin_log_watch); the row
 * is written at the end of the request, only when the answer was a success. A failed write is only noted in the error
 * log: it never stops what the administrator did.
 */

declare(strict_types=1);

/** Who passed the check of the account in this request (set by require_user). */
function admin_log_actor(?int $id = null): ?int
{
    static $who = null;
    if ($id !== null) $who = $id;
    return $who;
}

function admin_log_table(): void
{
    db()->exec('CREATE TABLE IF NOT EXISTS ' . t('admin_log') . ' (
        `id` INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        `admin_id` INT UNSIGNED NULL, `user_id` INT UNSIGNED NULL,
        `action` VARCHAR(40) NOT NULL, `detail` VARCHAR(500) NOT NULL DEFAULT \'{}\', `created_at` DATETIME NOT NULL,
        KEY `ix_user` (`user_id`), KEY `ix_created` (`created_at`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci');
}

/** Called by the router: for a POST admin.* route, the row is written when the request ends well. */
function admin_log_watch(string $route): void
{
    if (strncmp($route, 'admin.', 6) !== 0 || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') return;
    $body = json_decode((string)file_get_contents('php://input'), true);
    $body = is_array($body) ? $body : $_POST;
    // what it was about: ids and names only, never the content
    $detail = [];
    foreach (['id', 'user_id', 'userId', 'email', 'username', 'name', 'title', 'slug', 'role', 'status', 'rule', 'maxVenues', 'opens', 'household_id'] as $k) {
        if (isset($body[$k]) && is_scalar($body[$k]) && (string)$body[$k] !== '') $detail[$k] = mb_substr((string)$body[$k], 0, 80);
    }
    // an account: who it was, read before the route runs (it may delete it)
    $target = 0;
    if (strncmp($route, 'admin.user', 10) === 0) {
        $target = (int)($body['id'] ?? $body['user_id'] ?? $body['userId'] ?? 0);
        if ($target > 0) {
            try {
                $s = db()->prepare('SELECT email FROM ' . t('users') . ' WHERE id = ?');
                $s->execute([$target]);
                if ($email = $s->fetchColumn()) $detail['email'] = (string)$email;
            } catch (Throwable $e) {
            }
        }
    }
    register_shutdown_function(function () use ($route, $detail, $target) {
        $admin = admin_log_actor();
        $code = http_response_code();
        if (!$admin || ($code !== false && $code >= 300)) return;
        try {
            admin_log_table();
            db()->prepare('INSERT INTO ' . t('admin_log') . ' (admin_id, user_id, action, detail, created_at) VALUES (?,?,?,?,?)')
                ->execute([$admin, $target > 0 ? $target : null, substr($route, 6, 40), mb_substr(json_encode($detail, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}', 0, 500), gmdate('Y-m-d H:i:s')]);
        } catch (Throwable $e) {
            error_log('admin_log: ' . $e->getMessage());
        }
    });
}
