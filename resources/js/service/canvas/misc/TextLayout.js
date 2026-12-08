/**
 * Pure text layout helpers. They don't touch the canvas: text is measured
 * through the given callbacks, so they can be tested in node.
 */

const openingQuotes = '«»„“”"‚‘’‹›\'';
const closingQuotes = '»«“”"‘’‹›\'';
const guillemets = '«»‹›';

/**
 * Wrap the text in guillemets, unless the user typed quotation marks.
 *
 * A closing quote followed by punctuation («…».) counts as closed.
 *
 * @param {string} text
 * @returns {string}
 */
export function ensureGuillemets(text) {
    const trimmed = (text || '').trim();

    if (!trimmed) {
        return '';
    }

    const opened = openingQuotes.includes(trimmed[0]);
    const closed = endsWith(trimmed, closingQuotes);

    if (opened && closed) {
        return trimmed;
    }

    // complete half typed guillemets, but wrap texts that only start or end
    // with a quoted word: "Klima" ist wichtig -> «"Klima" ist wichtig»
    const start = guillemets.includes(trimmed[0]) ? '' : '«';
    const end = endsWith(trimmed, guillemets) ? '' : '»';

    return `${start}${trimmed}${end}`;
}

/**
 * Does the text end with one of the chars, optionally followed by punctuation?
 */
function endsWith(text, chars) {
    return new RegExp(`[${escapeForCharClass(chars)}][.,;:!?…]*$`).test(text);
}

function escapeForCharClass(chars) {
    return chars.replace(/[\\\]^-]/g, '\\$&');
}

/**
 * Break the text into lines of at most maxWidth and justify them.
 *
 * - '\n' starts a new paragraph
 * - words are separated by spaces and tabs only: no-break spaces (e.g.
 *   before French punctuation) keep words together
 * - a paragraph gets as many lines as with greedy breaking, but the breaks
 *   are balanced, so the gaps are stretched evenly (minimum raggedness)
 * - the last line of a paragraph and lines with a single word are left aligned
 * - a line is left aligned as well, if justifying would stretch the gaps
 *   beyond maxGapFactor times the width of a space
 * - a word wider than maxWidth gets a line of its own and sets overflow
 *
 * @param {string} text
 * @param {number} maxWidth
 * @param {function(string): number} measure width of a string
 * @param {{maxGapFactor?: number}} options
 * @returns {{
 *     lines: {words: {text: string, x: number, width: number}[], justified: boolean, width: number}[],
 *     overflow: boolean
 * }}
 */
export function layoutJustified(text, maxWidth, measure, {maxGapFactor = 3} = {}) {
    const spaceWidth = measure(' ');
    const widthCache = new Map();
    const widthOf = word => {
        if (!widthCache.has(word)) {
            widthCache.set(word, measure(word));
        }
        return widthCache.get(word);
    };

    const lines = [];
    let overflow = false;

    const paragraphs = (text || '').split('\n');

    for (const paragraph of paragraphs) {
        const words = paragraph.split(/[ \t\r]+/).filter(word => word.length);

        if (!words.length) {
            // keep empty paragraphs (blank lines) except at the very start/end
            lines.push({words: [], justified: false, width: 0, paragraphEnd: true});
            continue;
        }

        const measured = words.map(word => ({text: word, width: widthOf(word)}));

        if (measured.some(word => word.width > maxWidth)) {
            overflow = true;
        }

        const ranges = balancedBreaks(measured, maxWidth, spaceWidth);

        ranges.forEach(([start, end], index) => {
            const paragraphEnd = index === ranges.length - 1;
            lines.push(makeLine(measured.slice(start, end), maxWidth, spaceWidth, maxGapFactor, paragraphEnd));
        });
    }

    trimEmptyLines(lines);

    return {
        lines: lines.map(({paragraphEnd, ...line}) => line),
        overflow,
    };
}

/**
 * Break a paragraph greedily: as many words per line as possible.
 *
 * @returns {number[][]} [start, end) word indices per line
 */
function greedyBreaks(words, maxWidth, spaceWidth) {
    const ranges = [];
    let start = 0;
    let width = 0;

    words.forEach((word, index) => {
        if (index === start) {
            width = word.width;
            return;
        }

        if (width + spaceWidth + word.width > maxWidth) {
            ranges.push([start, index]);
            start = index;
            width = word.width;
        } else {
            width += spaceWidth + word.width;
        }
    });

    ranges.push([start, words.length]);

    return ranges;
}

/**
 * Break a paragraph into the same number of lines as greedy breaking, but
 * minimize the stretching of the justified lines (dynamic programming).
 * The last line is free: it is left aligned.
 *
 * @returns {number[][]} [start, end) word indices per line
 */
function balancedBreaks(words, maxWidth, spaceWidth) {
    const greedy = greedyBreaks(words, maxWidth, spaceWidth);
    const lineCount = greedy.length;
    const n = words.length;

    if (lineCount === 1) {
        return greedy;
    }

    const prefix = [0];
    words.forEach(word => prefix.push(prefix[prefix.length - 1] + word.width));

    const naturalWidth = (i, j) => prefix[j] - prefix[i] + spaceWidth * (j - i - 1);
    // a single word always gets its line, even if it is too wide
    const fits = (i, j) => j - i === 1 || naturalWidth(i, j) <= maxWidth;
    const badness = (i, j) => {
        const slack = Math.max(0, maxWidth - naturalWidth(i, j));
        const gaps = Math.max(1, j - i - 1);
        return (slack / (gaps * spaceWidth)) ** 3;
    };

    // cost[k][j]: words [0, j) set in k justified lines
    const cost = Array.from({length: lineCount}, () => new Array(n + 1).fill(Infinity));
    const from = Array.from({length: lineCount}, () => new Array(n + 1).fill(-1));
    cost[0][0] = 0;

    for (let k = 1; k < lineCount; k++) {
        for (let j = k; j < n; j++) {
            for (let i = j - 1; i >= k - 1 && fits(i, j); i--) {
                const total = cost[k - 1][i] + badness(i, j);

                if (total < cost[k][j]) {
                    cost[k][j] = total;
                    from[k][j] = i;
                }
            }
        }
    }

    // the last line takes the remaining words
    let bestStart = -1;
    let bestCost = Infinity;

    for (let i = n - 1; i >= lineCount - 1 && fits(i, n); i--) {
        if (cost[lineCount - 1][i] < bestCost) {
            bestCost = cost[lineCount - 1][i];
            bestStart = i;
        }
    }

    if (bestStart < 0) {
        return greedy;
    }

    const ranges = [[bestStart, n]];
    let end = bestStart;

    for (let k = lineCount - 1; k >= 1; k--) {
        const start = from[k][end];
        ranges.unshift([start, end]);
        end = start;
    }

    return ranges;
}

function makeLine(words, maxWidth, spaceWidth, maxGapFactor, paragraphEnd) {
    const wordsWidth = words.reduce((sum, word) => sum + word.width, 0);
    const naturalWidth = wordsWidth + spaceWidth * (words.length - 1);

    let gap = spaceWidth;
    let justified = false;

    if (!paragraphEnd && words.length > 1) {
        const stretchedGap = (maxWidth - wordsWidth) / (words.length - 1);

        if (stretchedGap <= spaceWidth * maxGapFactor) {
            gap = stretchedGap;
            justified = true;
        }
    }

    let x = 0;
    const positioned = words.map(word => {
        const placed = {text: word.text, x, width: word.width};
        x += word.width + gap;
        return placed;
    });

    return {
        words: positioned,
        justified,
        width: justified ? maxWidth : naturalWidth,
        paragraphEnd,
    };
}

function trimEmptyLines(lines) {
    while (lines.length && !lines[0].words.length) {
        lines.shift();
    }
    while (lines.length && !lines[lines.length - 1].words.length) {
        lines.pop();
    }
}

/**
 * Font size for a single line, so it fits into maxWidth.
 *
 * Text width grows linearly with the font size, so one measurement suffices.
 *
 * @param {string} text
 * @param {number} maxWidth
 * @param {function(string, number): number} measureAt width of the text at the given font size
 * @param {{maxSize: number, minSize?: number}} options
 * @returns {{size: number, fits: boolean}}
 */
export function fitSingleLine(text, maxWidth, measureAt, {maxSize, minSize = 0}) {
    if (!text || maxWidth <= 0) {
        return {size: maxSize, fits: !text};
    }

    const width = measureAt(text, maxSize);

    if (width <= maxWidth) {
        return {size: maxSize, fits: true};
    }

    const size = maxSize * maxWidth / width;

    if (size < minSize) {
        return {size: minSize, fits: false};
    }

    return {size, fits: true};
}

/**
 * Largest scale in [min, max] for which fits(scale) is true.
 *
 * fits must be monotonic: if it is true for a scale, it must be true for
 * every smaller scale.
 *
 * @param {function(number): boolean} fits
 * @param {{min: number, max?: number, precision?: number}} options
 * @returns {{scale: number, fits: boolean}}
 */
export function fitFontScale(fits, {min, max = 1, precision = 0.005}) {
    if (fits(max)) {
        return {scale: max, fits: true};
    }

    if (!fits(min)) {
        return {scale: min, fits: false};
    }

    let low = min;  // fits
    let high = max; // doesn't fit

    while (high - low > precision) {
        const mid = (low + high) / 2;

        if (fits(mid)) {
            low = mid;
        } else {
            high = mid;
        }
    }

    return {scale: low, fits: true};
}
