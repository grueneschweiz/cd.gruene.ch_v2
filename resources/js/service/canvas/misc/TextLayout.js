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
 * Cost of a line that can't be justified within maxGapFactor and is left
 * aligned in the middle of a paragraph, if it is empty. It dominates the
 * stretching costs. A ragged line costs less, the fuller it is, and a
 * nearly empty line costs most: two slightly ragged lines look better than
 * a lone short word.
 */
const raggedPenalty = 1000;

function raggedCost(slack, maxWidth) {
    const empty = slack / maxWidth;

    return raggedPenalty * (0.2 + 2 * empty * empty);
}

/**
 * Cost of a line that ends after a hyphen. Small: a hyphen break is fine,
 * but not to save a little stretching.
 */
const hyphenPenalty = 2;

/**
 * Break the text into lines of at most maxWidth and justify them.
 *
 * - '\n' starts a new paragraph
 * - words are separated by spaces and tabs only: no-break spaces (e.g.
 *   before French punctuation) keep words together
 * - a line may also end after the hyphen of a compound (Klima-Initiative)
 *   or at a soft hyphen (U+00AD), which is then drawn as '-'
 * - a paragraph gets as many lines as with greedy breaking, but the breaks
 *   are balanced, so the gaps are stretched evenly (minimum raggedness)
 * - the last line of a paragraph and lines with a single word are left aligned
 * - a line is left aligned as well, if justifying would stretch the gaps
 *   beyond maxGapFactor times the width of a space. The breaks avoid such
 *   lines, and prefer nearly full ones, where they can't be avoided.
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

        const pieces = words.flatMap(word => splitWord(word).map((piece, index) => ({
            text: piece.text,
            width: widthOf(piece.text),
            attached: index > 0,
            // added at the line end, if the line breaks after this piece
            breakWidth: piece.softHyphen ? widthOf('-') : 0,
        })));

        if (pieces.some(piece => piece.width > maxWidth)) {
            overflow = true;
        }

        const ranges = balancedBreaks(pieces, maxWidth, spaceWidth, maxGapFactor);

        ranges.forEach(([start, end], index) => {
            const paragraphEnd = index === ranges.length - 1;
            const brokenWord = !!pieces[end]?.attached;
            lines.push(makeLine(pieces.slice(start, end), maxWidth, spaceWidth, maxGapFactor, paragraphEnd, brokenWord));
        });
    }

    trimEmptyLines(lines);

    return {
        lines: lines.map(({paragraphEnd, ...line}) => line),
        overflow,
    };
}

/**
 * Split a word after the hyphens of a compound: Klima-Initiative ->
 * ['Klima-', 'Initiative']. Only between letters, with at least two
 * letters on each side, so 2020-2024, E-Bike or -5 stay together.
 *
 * @param {string} word
 * @returns {string[]}
 */
export function splitAtHyphens(word) {
    return word.split(/(?<=\p{L}{2}-)(?=\p{L}{2})/u);
}

/**
 * Split a word at its soft hyphens (U+00AD) and after the hyphens of a
 * compound.
 *
 * @param {string} word
 * @returns {{text: string, softHyphen: boolean}[]} softHyphen: a soft
 *     hyphen follows the piece
 */
export function splitWord(word) {
    const parts = word.split('\u00AD').filter(part => part.length);

    return parts.flatMap((part, index) => {
        const pieces = splitAtHyphens(part).map(text => ({text, softHyphen: false}));
        pieces[pieces.length - 1].softHyphen = index < parts.length - 1;
        return pieces;
    });
}

/**
 * Break a paragraph greedily: as many pieces per line as possible.
 *
 * @returns {number[][]} [start, end) piece indices per line
 */
function greedyBreaks(pieces, maxWidth, spaceWidth) {
    const ranges = [];
    let start = 0;
    let width = 0;

    pieces.forEach((piece, index) => {
        if (index === start) {
            width = piece.width;
            return;
        }

        const added = (piece.attached ? 0 : spaceWidth) + piece.width;
        const hyphen = pieces[index + 1]?.attached ? piece.breakWidth : 0;

        if (width + added + hyphen > maxWidth) {
            ranges.push([start, index]);
            start = index;
            width = piece.width;
        } else {
            width += added;
        }
    });

    ranges.push([start, pieces.length]);

    return ranges;
}

/**
 * Break a paragraph into the same number of lines as greedy breaking, but
 * with minimal cost (dynamic programming): few ragged lines (see
 * raggedCost), then evenly stretched gaps. The last line is free: it is
 * left aligned.
 *
 * @returns {number[][]} [start, end) piece indices per line
 */
function balancedBreaks(pieces, maxWidth, spaceWidth, maxGapFactor) {
    const greedy = greedyBreaks(pieces, maxWidth, spaceWidth);
    const n = pieces.length;

    const prefix = [0];
    const spaces = [0]; // spaces[k]: number of spaces before pieces [1, k)
    pieces.forEach((piece, index) => {
        prefix.push(prefix[index] + piece.width);
        spaces.push(spaces[index] + (index > 0 && !piece.attached ? 1 : 0));
    });

    const gapsOf = (i, j) => spaces[j] - spaces[i + 1];
    // including the hyphen, if the line ends at a soft hyphen
    const naturalWidth = (i, j) => prefix[j] - prefix[i] + spaceWidth * gapsOf(i, j)
        + (pieces[j]?.attached ? pieces[j - 1].breakWidth : 0);
    // a single piece always gets its line, even if it is too wide
    const fits = (i, j) => j - i === 1 || naturalWidth(i, j) <= maxWidth;

    const lineCost = (i, j) => {
        const slack = Math.max(0, maxWidth - naturalWidth(i, j));
        const gaps = gapsOf(i, j);
        const hyphen = pieces[j]?.attached ? hyphenPenalty : 0;

        if (!gaps) {
            // can't be justified: fine, if it is (almost) full
            return hyphen + (slack > spaceWidth * maxGapFactor ? raggedCost(slack, maxWidth) : 0);
        }

        const stretch = slack / (gaps * spaceWidth);

        if (1 + stretch > maxGapFactor) {
            return hyphen + raggedCost(slack, maxWidth);
        }

        return hyphen + stretch ** 3;
    };

    const lineCount = greedy.length;

    if (lineCount === 1) {
        return greedy;
    }

    // cost[k][j]: pieces [0, j) set in k lines that aren't the last one
    const cost = Array.from({length: lineCount}, () => new Array(n + 1).fill(Infinity));
    const from = Array.from({length: lineCount}, () => new Array(n + 1).fill(-1));
    cost[0][0] = 0;

    for (let k = 1; k < lineCount; k++) {
        for (let j = k; j < n; j++) {
            for (let i = j - 1; i >= k - 1 && fits(i, j); i--) {
                const total = cost[k - 1][i] + lineCost(i, j);

                if (total < cost[k][j]) {
                    cost[k][j] = total;
                    from[k][j] = i;
                }
            }
        }
    }

    // the last line takes the remaining pieces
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

/**
 * Set the pieces of a line. Pieces of a compound are joined into one word.
 * If the line ends inside a word at a soft hyphen, a '-' is added.
 */
function makeLine(pieces, maxWidth, spaceWidth, maxGapFactor, paragraphEnd, brokenWord) {
    const words = [];

    pieces.forEach(piece => {
        const last = words[words.length - 1];

        if (piece.attached && last) {
            last.text += piece.text;
            last.width += piece.width;
        } else {
            words.push({text: piece.text, width: piece.width});
        }
    });

    const lastPiece = pieces[pieces.length - 1];

    if (brokenWord && lastPiece.breakWidth) {
        const last = words[words.length - 1];
        last.text += '-';
        last.width += lastPiece.breakWidth;
    }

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
 * Font size and lines of a name: one line, if it fits at breakScale or
 * more of maxSize, else two balanced lines, broken at a space. Both lines
 * get the same size.
 *
 * Two lines are only used, if they fit and give a larger size than one
 * line (or one line doesn't fit either).
 *
 * @param {string} text
 * @param {number[]} lineWidths max width of the first and the second line
 * @param {function(string, number): number} measureAt width of the text at the given font size
 * @param {{
 *     maxSize: number,
 *     breakScale: number,
 *     minSize?: number,
 *     minSizeTwoLines?: number,
 *     lineCount?: number
 * }} options
 *     minSize: of a single line, minSizeTwoLines: of two lines,
 *     lineCount: 1 or 2 to skip the decision (a name without a space
 *     always gets one line)
 * @returns {{lines: string[], size: number, fits: boolean}}
 */
export function fitName(text, lineWidths, measureAt, {maxSize, breakScale, minSize = 0, minSizeTwoLines = minSize, lineCount}) {
    if (!text) {
        return {lines: [], size: maxSize, fits: true};
    }

    const words = text.split(/\s+/).filter(word => word.length);
    const oneLine = () => ({lines: [text], ...fitSingleLine(text, lineWidths[0], measureAt, {maxSize, minSize})});

    if (words.length < 2 || lineCount === 1) {
        return oneLine();
    }

    const twoLines = splitName(words, lineWidths, measureAt, {maxSize, minSize: minSizeTwoLines});

    if (lineCount === 2) {
        return twoLines;
    }

    const single = oneLine();

    if (single.fits && single.size >= breakScale * maxSize) {
        return single;
    }

    if (twoLines.fits !== single.fits) {
        return twoLines.fits ? twoLines : single;
    }

    return twoLines.size > single.size ? twoLines : single;
}

/**
 * The best break of a name into two lines: the largest size, and the most
 * balanced lines, if several breaks fit at maxSize.
 */
function splitName(words, lineWidths, measureAt, {maxSize, minSize}) {
    let best = null;

    for (let k = 1; k < words.length; k++) {
        const lines = [words.slice(0, k).join(' '), words.slice(k).join(' ')];
        // how full the fuller line is at maxSize
        const fill = Math.max(...lines.map((line, index) => measureAt(line, maxSize) / lineWidths[index]));

        if (!best || fill < best.fill) {
            best = {lines, fill};
        }
    }

    const size = Math.min(maxSize, maxSize / best.fill);

    return size < minSize
        ? {lines: best.lines, size: minSize, fits: false}
        : {lines: best.lines, size, fits: true};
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
