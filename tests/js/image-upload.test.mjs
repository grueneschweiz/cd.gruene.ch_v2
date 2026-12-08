import assert from 'node:assert/strict';
import test from 'node:test';
import {createLoader} from './support/esm-loader.mjs';

const galleryProfile = {id: 'gallery', uploadRaw: true, legal: true, private: false, reuseOriginal: true};
const privateProfile = {id: 'private', uploadRaw: false, legal: false, private: true, reuseOriginal: false};

async function loadComponents(api, browser) {
    const {importFile} = createLoader({
        globals: {window: browser},
        real: ['/ImageUpload', '/Snackbar', '/SaveProfiles'],
        stub(specifier, {synthetic}) {
            if (specifier.endsWith('/Api')) {
                return synthetic({default: () => api});
            }
            if (specifier.endsWith('/Constants')) {
                return synthetic({
                    BackgroundTypes: {image: 'custom'},
                    Formats: {digital: 'digital', printProfessional: 'printProfessional'},
                    HugeImageJpegQuality: 0.8,
                    HugeImageSurfaceLimit: 100000000,
                    Media: {print: 'print'},
                    RegularImageQuality: 0.9,
                });
            }
            if (specifier === 'vuex') {
                return synthetic({mapGetters: () => ({})});
            }
            if (specifier === 'vuelidate/lib/validators') {
                return synthetic(Object.fromEntries(
                    ['required', 'maxLength', 'url', 'requiredIf', 'requiredUnless']
                        .map(name => [name, () => true])
                ));
            }
        },
    });

    return {
        dialog: (await importFile('resources/js/components/organisms/OImageDialog.vue')).default,
        form: (await importFile('resources/js/components/molecules/MLegalForm.vue')).default,
        unauthorized: (await importFile('resources/js/mixins/UnauthorizedHandlerMixin.js')).default,
    };
}

function deferred() {
    let resolve;
    const promise = new Promise(callback => resolve = callback);
    return {promise, resolve};
}

const flush = () => new Promise(setImmediate);

async function fixture({photo = true, failures = {}, profile = galleryProfile} = {}) {
    const requests = [];
    const notices = [];
    const events = [];
    const api = {
        post(endpoint, payload) {
            requests.push({method: 'POST', endpoint, payload});
            const stage = endpoint === 'files/images'
                ? (payload.filename.startsWith('raw-') ? 'rawUpload' : 'finalUpload')
                : endpoint === 'images' ? `${payload.type}Meta` : 'legal';
            const error = failures[stage]?.shift();
            if (error) {
                return Promise.reject(error);
            }
            return Promise.resolve({data: {id: 123, src: 'https://example.test/image.png'}});
        },
        get(endpoint) {
            requests.push({method: 'GET', endpoint});
            const error = failures.processing?.shift();
            return error ? Promise.reject(error) : Promise.resolve({data: {}});
        },
    };
    const browser = {location: {href: ''}};
    const definitions = await loadComponents(api, browser);
    const context = {
        $t: message => message,
        $emit: event => events.push(event),
        handleUnauthorized: definitions.unauthorized.methods.handleUnauthorized,
        $store: {
            dispatch(action, snackbar) {
                assert.equal(action, 'snackbar/push');
                const retry = deferred();
                notices.push({message: snackbar.message, retry});
                return retry.promise;
            },
        },
        snackErrorRetry(error, message) {
            const retry = deferred();
            notices.push({error, message, retry});
            return retry.promise;
        },
        snackErrorDismiss(error, message) {
            notices.push({error, message});
        },
    };
    const dialog = {
        ...definitions.dialog.data(), ...context,
        imageData: {}, profile, hasRawImage: photo && profile.uploadRaw,
        rawImageDataUrl: 'data:image/png;base64,AA==', rawImageExtension: 'png',
        finalImageDataUrl: 'data:image/png;base64,AA==', finalImageFileExtension: 'png',
        backgroundType: photo ? 'custom' : 'gradient', backgroundImageId: null,
        logoId: null, keywords: '', bleed: 0, resolution: 72,
        downloadLink: 'https://example.test/image.png',
    };
    for (const [name, method] of Object.entries(definitions.dialog.methods)) {
        dialog[name] = method.bind(dialog);
    }
    dialog.uniqueFilename = () => 'regression';
    definitions.dialog.created.call(dialog);

    const form = {
        ...context, imageUpload: dialog.uploadPromise, saving: false,
        payload: {originator_type: 'agency', originator: 'Photographer', shared: false},
        $emit(event) {
            events.push(event);
            if (event === 'completed') {
                dialog.onLegalUploadCompleted();
            } else if (event === 'saving') {
                dialog.legalFormHidden = true;
            }
        },
    };
    for (const [name, method] of Object.entries(definitions.form.methods)) {
        form[name] = method.bind(form);
    }
    form.validate = () => true;
    return {dialog, form, requests, notices, events, browser};
}

test('photo saves use the uploaded original ID for legal information', async () => {
    const {dialog, form, requests, notices} = await fixture();
    const saving = dialog.save();
    await Promise.all([saving, form.submit()]);
    assert.ok(requests.some(request => request.endpoint === 'images/123/legal'));
    assert.equal(dialog.downloadReady, true);
    assert.equal(dialog.showLegalCheck, false);
    assert.deepEqual(notices, []);
});

for (const stage of ['rawUpload', 'rawMeta']) {
    test(`${stage} failure blocks final and legal saves until retry succeeds`, async () => {
        const {dialog, form, requests, notices} = await fixture({failures: {
            [stage]: [{response: {status: 500}}],
        }});
        const saving = dialog.save();
        const legalSaving = form.submit();
        await flush();
        assert.equal(notices.length, 1);
        assert.ok(!requests.some(request => request.endpoint.endsWith('/legal')));
        assert.ok(!requests.some(request => request.payload?.filename?.startsWith('final-')));
        assert.equal(dialog.downloadReady, false);
        notices[0].retry.resolve();
        await Promise.all([saving, legalSaving]);
        assert.equal(dialog.imageData.originalId, 123);
        assert.ok(requests.some(request => request.endpoint === 'images/123/legal'));
        assert.equal(dialog.downloadReady, true);
    });
}

for (const stage of ['finalUpload', 'finalMeta', 'processing']) {
    test(`${stage} failure blocks bars-only downloads until retry succeeds`, async () => {
        const {dialog, requests, notices} = await fixture({photo: false, failures: {
            [stage]: [{response: {status: 500}}],
        }});
        const saving = dialog.save();
        await flush();
        assert.equal(dialog.downloadReady, false);
        assert.equal(notices.length, 1);
        notices[0].retry.resolve();
        await saving;
        assert.equal(dialog.finalImageSrc, 'https://example.test/image.png');
        assert.equal(dialog.imageProcessingStatus, 1);
        assert.equal(dialog.downloadReady, true);
        assert.ok(!requests.some(request => request.endpoint.endsWith('/legal')));
    });
}

for (const photo of [true, false]) {
    test(`oversized ${photo ? 'raw' : 'final'} uploads stop without cascading errors`, async () => {
        const stage = photo ? 'rawUpload' : 'finalUpload';
        const {dialog, form, requests, notices, events} = await fixture({photo, failures: {
            [stage]: [{response: {status: 422, data: {errors: {
                base64data: ['Max file size exceeded.'],
            }}}}],
        }});
        const saving = dialog.save();
        if (photo) {
            form.submit();
        }
        await saving;
        await flush();
        assert.equal(notices.length, 1);
        assert.equal(notices[0].message, `images.create.maxFileSizeExceeded${photo ? 'Raw' : 'Final'}`);
        assert.equal(dialog.downloadReady, false);
        assert.deepEqual(events.filter(event => event === 'close'), ['close']);
        assert.ok(!requests.some(request => request.endpoint === 'images' || request.endpoint.endsWith('/legal')));
    });
}

test('legal retries remain pending and retain the valid image ID', async () => {
    const {form, requests, notices, events} = await fixture({failures: {
        legal: [{response: {status: 500}}],
    }});
    form.saving = true;
    const saving = form.save(123);
    await flush();
    assert.equal(form.saving, true);
    assert.ok(!events.includes('completed'));
    notices[0].retry.resolve();
    await saving;
    assert.equal(form.saving, false);
    assert.equal(events.filter(event => event === 'completed').length, 1);
    assert.ok(requests.every(request => request.endpoint === 'images/123/legal'));
});

test('legal saving never posts a missing image ID', async () => {
    const {form, requests} = await fixture();
    for (const imageId of [undefined, null, 0]) {
        form.saving = true;
        await form.save(imageId);
        assert.equal(form.saving, false);
    }
    assert.deepEqual(requests, []);
});

for (const status of [401, 419]) {
    for (const stage of ['rawUpload', 'rawMeta', 'finalUpload', 'finalMeta', 'processing']) {
        test(`${status} during ${stage} offers login without advancing the export`, async testContext => {
            testContext.mock.method(console, 'error', () => {});
            const photo = stage.startsWith('raw');
            const {dialog, form, requests, notices, browser} = await fixture({photo, failures: {
                [stage]: [{response: {status}}],
            }});
            let completed = false;
            dialog.save().then(() => completed = true);
            if (photo) {
                form.submit();
            }
            await flush();
            assert.equal(notices.length, 1);
            assert.equal(notices[0].message, 'snackbar.unauthorized');
            const requestCount = requests.length;
            notices[0].retry.resolve();
            await flush();
            assert.equal(browser.location.href, '/');
            assert.equal(completed, false);
            assert.equal(dialog.downloadReady, false);
            assert.equal(requests.length, requestCount);
            assert.ok(!requests.some(request => request.endpoint.endsWith('/legal')));
        });
    }

    test(`${status} during legal saving offers login without reporting completion`, async testContext => {
        testContext.mock.method(console, 'error', () => {});
        const {form, requests, notices, events, browser} = await fixture({failures: {
            legal: [{response: {status}}],
        }});
        form.saving = true;
        form.save(123);
        await flush();
        assert.equal(notices.length, 1);
        assert.equal(notices[0].message, 'snackbar.unauthorized');
        notices[0].retry.resolve();
        await flush();
        assert.equal(browser.location.href, '/');
        assert.equal(form.saving, true);
        assert.ok(!events.includes('completed'));
        assert.equal(requests.length, 1);
    });
}
test('private saves upload only the final image, flagged private and without original', async () => {
    const {dialog, requests, notices, events} = await fixture({profile: privateProfile});
    await dialog.save();

    assert.equal(dialog.showLegalCheck, false);
    assert.ok(!requests.some(request => request.payload?.filename?.startsWith('raw-')));
    assert.ok(!requests.some(request => request.endpoint.endsWith('/legal')));

    const metas = requests.filter(request => request.endpoint === 'images');
    assert.equal(metas.length, 1);
    assert.equal(metas[0].payload.type, 'final');
    assert.equal(metas[0].payload.private, true);
    assert.ok(!('original_id' in metas[0].payload));

    assert.ok(requests.some(request => request.method === 'GET'), 'the download is pre-processed on the server');
    assert.equal(dialog.downloadReady, true);
    assert.ok(!events.includes('original-saved'));
    assert.deepEqual(notices, []);
});

test('gallery saves keep the exact final meta payload shape', async () => {
    const {dialog, form, requests} = await fixture();
    await Promise.all([dialog.save(), form.submit()]);

    const finalMeta = requests.find(request => request.endpoint === 'images' && request.payload.type === 'final');
    assert.deepEqual(Object.keys(finalMeta.payload).sort(), [
        'background', 'bleed', 'filename', 'keywords', 'logo_id', 'original_id', 'resolution', 'type',
    ]);
    assert.equal(finalMeta.payload.original_id, 123);
});

for (const status of [401, 419]) {
    test(`${status} during a private final upload offers login without advancing the export`, async testContext => {
        testContext.mock.method(console, 'error', () => {});
        const {dialog, notices, browser} = await fixture({profile: privateProfile, failures: {
            finalMeta: [{response: {status}}],
        }});
        let completed = false;
        dialog.save().then(() => completed = true);
        await flush();
        assert.equal(notices.length, 1);
        assert.equal(notices[0].message, 'snackbar.unauthorized');
        notices[0].retry.resolve();
        await flush();
        assert.equal(browser.location.href, '/');
        assert.equal(completed, false);
        assert.equal(dialog.downloadReady, false);
    });
}
