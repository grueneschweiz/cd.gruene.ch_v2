import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const {importFile} = createLoader({real: ['/Constants']});
const {
    SaveProfiles,
    createGallerySaveRequest,
    createPrivateSaveRequest,
    hasRawUpload,
    finalMetaPayload,
    rawMetaPayload,
    downloadExtension,
    downloadUrl,
} = await importFile('resources/js/service/save/SaveProfiles.js');

const photo = {width: 10, height: 10};
const fields = {
    logoId: 7,
    backgroundType: 'custom',
    bleed: 35,
    resolution: 300,
    keywords: '  Hello world ',
    download: {format: 'digital', colorEncoding: 'sRGB', media: 'screen'},
    raw: {image: photo, mimeType: 'image/jpeg', reuseId: null},
};

test('gallery requests upload the raw photo unless it is reused', () => {
    const request = createGallerySaveRequest(fields);
    assert.equal(request.profile, SaveProfiles.gallery);
    assert.equal(request.keywords, 'Hello world');
    assert.equal(hasRawUpload(request), true);

    assert.equal(hasRawUpload(createGallerySaveRequest({...fields, raw: {...fields.raw, reuseId: 3}})), false);
    assert.equal(hasRawUpload(createGallerySaveRequest({...fields, backgroundType: 'gradient'})), false);
    assert.equal(hasRawUpload(createGallerySaveRequest({...fields, raw: null})), false);
});

test('private requests never upload the raw photo', () => {
    const request = createPrivateSaveRequest(fields);
    assert.equal(request.profile, SaveProfiles.private);
    assert.equal(request.raw, null);
    assert.equal(hasRawUpload(request), false);
});

test('requests are frozen', () => {
    const request = createPrivateSaveRequest(fields);
    assert.ok(Object.isFrozen(request));
    assert.ok(Object.isFrozen(request.download));
});

test('the gallery final payload has the legacy shape', () => {
    const request = createGallerySaveRequest(fields);
    assert.deepEqual({...finalMetaPayload(request, {filename: 'final-1.png', originalId: 5})}, {
        logo_id: 7,
        background: 'custom',
        type: 'final',
        original_id: 5,
        filename: 'final-1.png',
        keywords: 'Hello world',
        bleed: 35,
        resolution: 300,
    });
});

test('the private final payload is flagged and has no original', () => {
    const request = createPrivateSaveRequest(fields);
    const payload = finalMetaPayload(request, {filename: 'final-1.png', originalId: 5});
    assert.equal(payload.private, true);
    assert.ok(!('original_id' in payload));
});

test('the raw payload', () => {
    assert.deepEqual({...rawMetaPayload(createGallerySaveRequest(fields), 'raw-1.jpeg')}, {
        background: 'custom',
        type: 'raw',
        filename: 'raw-1.jpeg',
        keywords: 'Hello world',
    });
});

test('download extension and url', () => {
    assert.equal(downloadExtension('digital', 'png'), 'png');
    assert.equal(downloadExtension('printSelf', 'png'), 'pdf');
    assert.equal(downloadUrl(null, fields.download, 300, 'png'), null);

    const digital = new URL(downloadUrl('https://example.test/files/images/1', fields.download, 300, 'png'));
    assert.equal(digital.searchParams.get('format'), 'png');
    assert.equal(digital.searchParams.get('color_profile'), 'sRGB');
    assert.equal(digital.searchParams.get('bleed'), '0');
    assert.equal(digital.searchParams.get('resolution'), null);

    const print = new URL(downloadUrl(
        'https://example.test/files/images/1',
        {format: 'printProfessional', colorEncoding: 'FOGRA51', media: 'print'},
        300,
        'pdf'
    ));
    assert.equal(print.searchParams.get('bleed'), '1');
    assert.equal(print.searchParams.get('resolution'), '300');
});
