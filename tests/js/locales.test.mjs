import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

// en.json is the reference: see docs/translations.md
const REFERENCE = 'en';
const LANGUAGES = ['de', 'fr'];

function load(lang) {
    const url = new URL(`../../resources/js/locales/${lang}.json`, import.meta.url);
    return JSON.parse(fs.readFileSync(url, 'utf8'));
}

function flatten(messages, prefix = '') {
    const flat = {};
    for (const [key, value] of Object.entries(messages)) {
        const path = prefix + key;
        if (value !== null && typeof value === 'object') {
            Object.assign(flat, flatten(value, `${path}.`));
        } else {
            flat[path] = value;
        }
    }
    return flat;
}

function placeholders(message) {
    return [...String(message).matchAll(/\{\s*(\w+)\s*\}/g)].map(match => match[1]).sort();
}

function pluralForms(message) {
    return String(message).split('|').length;
}

const reference = flatten(load(REFERENCE));

test('the only locales are the reference and the translated languages', () => {
    const files = fs.readdirSync(new URL('../../resources/js/locales/', import.meta.url))
        .filter(file => file.endsWith('.json'))
        .map(file => file.replace(/\.json$/, ''))
        .sort();
    assert.deepEqual(files, [REFERENCE, ...LANGUAGES].sort());
});

for (const lang of LANGUAGES) {
    const translation = flatten(load(lang));

    test(`${lang}.json has every key of ${REFERENCE}.json`, () => {
        const missing = Object.keys(reference).filter(key => !(key in translation));
        assert.deepEqual(missing, [], `missing in ${lang}.json`);
    });

    test(`${lang}.json has no key that ${REFERENCE}.json lacks`, () => {
        const extra = Object.keys(translation).filter(key => !(key in reference));
        assert.deepEqual(extra, [], `only in ${lang}.json`);
    });

    test(`${lang}.json uses the same placeholders and plural forms as ${REFERENCE}.json`, () => {
        const mismatches = [];
        for (const [key, message] of Object.entries(reference)) {
            if (!(key in translation)) {
                continue;
            }
            const expected = placeholders(message);
            const actual = placeholders(translation[key]);
            if (expected.join() !== actual.join()) {
                mismatches.push(`${key}: {${expected.join('}, {')}} vs {${actual.join('}, {')}}`);
            }
            if (pluralForms(message) !== pluralForms(translation[key])) {
                mismatches.push(`${key}: ${pluralForms(message)} vs ${pluralForms(translation[key])} plural forms`);
            }
            if (typeof translation[key] !== 'string' || translation[key].trim() === '') {
                mismatches.push(`${key}: empty translation`);
            }
        }
        assert.deepEqual(mismatches, []);
    });
}
