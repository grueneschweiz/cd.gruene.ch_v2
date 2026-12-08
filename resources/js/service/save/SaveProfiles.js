import {BackgroundTypes, Formats, Media} from "../canvas/Constants";

/**
 * How an image is saved.
 *
 * - gallery: today's behaviour of the image editor. The raw photo is uploaded
 *   with its legal information, the final image is visible to everybody.
 * - private: only the final image is uploaded and only its owner may see it.
 *   Used for personal images (e.g. campaign posts of candidates).
 */
export const SaveProfiles = Object.freeze({
    gallery: Object.freeze({
        id: 'gallery',
        uploadRaw: true,
        legal: true,
        private: false,
        reuseOriginal: true,
    }),
    private: Object.freeze({
        id: 'private',
        uploadRaw: false,
        legal: false,
        private: true,
        reuseOriginal: false,
    }),
});

/**
 * Everything the save dialog needs to know about an image.
 *
 * Built by the editor at the moment the user clicks "generate", so the
 * dialog does not depend on any store.
 *
 * @typedef {Object} SaveRequest
 * @property {Object} profile one of SaveProfiles
 * @property {number|null} logoId
 * @property {string} backgroundType one of BackgroundTypes
 * @property {number} bleed in px
 * @property {number} resolution in dpi
 * @property {string} keywords searchable text of the image
 * @property {{format: string, colorEncoding: string, media: string}} download
 * @property {{image: HTMLCanvasElement|null, mimeType: string|null, reuseId: number|null}|null} raw
 */

function createRequest(profile, fields) {
    return Object.freeze({
        profile,
        logoId: fields.logoId ?? null,
        backgroundType: fields.backgroundType,
        bleed: fields.bleed ?? 0,
        resolution: fields.resolution,
        keywords: (fields.keywords ?? '').trim(),
        download: Object.freeze({...fields.download}),
        raw: fields.raw ? Object.freeze({...fields.raw}) : null,
    });
}

/**
 * @returns {SaveRequest}
 */
export function createGallerySaveRequest(fields) {
    return createRequest(SaveProfiles.gallery, fields);
}

/**
 * Private images never upload the raw photo.
 *
 * @returns {SaveRequest}
 */
export function createPrivateSaveRequest(fields) {
    return createRequest(SaveProfiles.private, {...fields, raw: null});
}

/**
 * Must the raw (background) image be uploaded before the final image?
 */
export function hasRawUpload(request) {
    return !!(request.profile.uploadRaw
        && request.backgroundType === BackgroundTypes.image
        && request.raw
        && request.raw.image
        && !request.raw.reuseId);
}

/**
 * Meta data of the final image.
 *
 * The gallery payload has exactly the shape the editor always sent.
 *
 * @param {{profile, logoId, backgroundType, keywords, bleed, resolution}} fields
 * @param {{filename: string, originalId: number|undefined}} file
 */
export function finalMetaPayload(fields, {filename, originalId}) {
    const payload = {
        logo_id: fields.logoId,
        background: fields.backgroundType,
        type: 'final',
        original_id: originalId,
        filename,
        keywords: fields.keywords,
        bleed: fields.bleed,
        resolution: fields.resolution,
    };

    if (fields.profile.private) {
        delete payload.original_id;
        payload.private = true;
    }

    return payload;
}

/**
 * Meta data of the raw image.
 *
 * @param {{backgroundType, keywords}} fields
 * @param {string} filename
 */
export function rawMetaPayload(fields, filename) {
    return {
        background: fields.backgroundType,
        type: 'raw',
        filename,
        keywords: fields.keywords,
    };
}

/**
 * The file extension of the downloaded image.
 *
 * @param {string} format one of Formats
 * @param {string} finalImageExtension the extension of the uploaded final image
 */
export function downloadExtension(format, finalImageExtension) {
    if (format === Formats.digital) {
        return finalImageExtension;
    }

    return 'pdf';
}

/**
 * The URL to download the processed final image from the server.
 *
 * @param {string|null} src the final image's src as returned by the server
 * @param {{format, colorEncoding, media}} download
 * @param {number} resolution
 * @param {string} extension see downloadExtension()
 */
export function downloadUrl(src, download, resolution, extension) {
    if (!src) {
        return null;
    }

    const url = new URL(src);
    url.searchParams.append('format', extension);
    url.searchParams.append('color_profile', download.colorEncoding);
    url.searchParams.append('bleed', download.format === Formats.printProfessional ? '1' : '0');

    if (Media.print === download.media) {
        url.searchParams.append('resolution', resolution);
    }

    return url.href;
}
