import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const {importFile} = createLoader({real: ['/CampaignConstants']});
const {bubbleLangForLogo} = await importFile('resources/js/service/campaign/BubbleLanguage.js');

test('the logo defines the language', () => {
    for (const logo of ['gruene', 'alternative', 'alternative-stadt-zug', 'basta', 'junge-gruene']) {
        assert.equal(bubbleLangForLogo(logo, 'fr'), 'de', logo);
    }
    for (const logo of ['verts', 'vert-e-s', 'jeunes-vert-e-s']) {
        assert.equal(bubbleLangForLogo(logo, 'de'), 'fr', logo);
    }
    for (const logo of ['verdi', 'giovani-verdi']) {
        assert.equal(bubbleLangForLogo(logo, 'de'), 'it', logo);
    }
});

test('bilingual logos, verda and no logo follow the UI language', () => {
    for (const logo of ['gruene-verts', 'gruene-vert-e-s', 'verda', null, undefined]) {
        assert.equal(bubbleLangForLogo(logo, 'fr'), 'fr');
        assert.equal(bubbleLangForLogo(logo, 'fr-CH'), 'fr');
        assert.equal(bubbleLangForLogo(logo, 'it'), 'it');
        assert.equal(bubbleLangForLogo(logo, 'de'), 'de');
        assert.equal(bubbleLangForLogo(logo, 'en'), 'de');
        assert.equal(bubbleLangForLogo(logo, ''), 'de');
    }
});
