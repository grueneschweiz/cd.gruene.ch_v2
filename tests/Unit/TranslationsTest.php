<?php

namespace Tests\Unit;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The backend translations in resources/lang must be complete.
 * The English files are the reference: see docs/translations.md
 */
class TranslationsTest extends TestCase
{
    private const REFERENCE = 'en';

    /**
     * Laravel's default validation messages exist in English only.
     * Laravel falls back to English for them.
     */
    private const REFERENCE_ONLY = ['validation.php'];

    /**
     * @return list<array{string}>
     */
    public static function languages(): array
    {
        return [['de'], ['fr']];
    }

    #[DataProvider('languages')]
    public function testSameFiles(string $lang): void
    {
        $expected = array_values(array_diff(self::files(self::REFERENCE), self::REFERENCE_ONLY));

        $this->assertSame($expected, self::files($lang));
    }

    #[DataProvider('languages')]
    public function testSameKeysAndPlaceholders(string $lang): void
    {
        $problems = [];

        foreach (self::files($lang) as $file) {
            $referencePath = self::path(self::REFERENCE, $file);
            if (! file_exists($referencePath)) {
                continue; // reported by testSameFiles
            }

            $reference   = self::flatten(require $referencePath);
            $translation = self::flatten(require self::path($lang, $file));

            foreach (array_diff_key($reference, $translation) as $key => $_) {
                $problems[] = "$file: '$key' is missing";
            }
            foreach (array_diff_key($translation, $reference) as $key => $_) {
                $problems[] = "$file: '$key' does not exist in ".self::REFERENCE;
            }
            foreach (array_intersect_key($reference, $translation) as $key => $message) {
                $expected = self::placeholders($message);
                $actual   = self::placeholders($translation[$key]);
                if ($expected !== $actual) {
                    $problems[] = "$file: '$key' has placeholders [".implode(', ', $actual)
                        .'] instead of ['.implode(', ', $expected).']';
                }
                if (trim((string) $translation[$key]) === '') {
                    $problems[] = "$file: '$key' is empty";
                }
            }
        }

        $this->assertSame([], $problems);
    }

    private static function path(string $lang, string $file = ''): string
    {
        return dirname(__DIR__, 2)."/resources/lang/$lang/$file";
    }

    /**
     * @return list<string>
     */
    private static function files(string $lang): array
    {
        $files = array_map('basename', glob(self::path($lang, '*.php')) ?: []);
        sort($files);

        return $files;
    }

    /**
     * @param array<mixed> $messages
     *
     * @return array<string, mixed>
     */
    private static function flatten(array $messages, string $prefix = ''): array
    {
        $flat = [];
        foreach ($messages as $key => $value) {
            if (is_array($value)) {
                $flat += self::flatten($value, "$prefix$key.");
            } else {
                $flat["$prefix$key"] = $value;
            }
        }

        return $flat;
    }

    /**
     * Laravel placeholders such as :name, :Name or :NAME.
     *
     * @return list<string>
     */
    private static function placeholders(mixed $message): array
    {
        preg_match_all('/:([a-zA-Z_]+)/', (string) $message, $matches);
        $names = array_map('strtolower', $matches[1]);
        sort($names);

        return $names;
    }
}
