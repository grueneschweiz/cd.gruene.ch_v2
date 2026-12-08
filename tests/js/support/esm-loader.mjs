import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const repoRoot = new URL('../../../', import.meta.url);

/**
 * Load the app's ES modules (and the <script> of .vue files) in node.
 *
 * package.json has no "type": "module", so node would treat the sources as
 * CommonJS. This loader evaluates them as vm.SourceTextModules instead
 * (requires node --experimental-vm-modules, see npm test).
 *
 * Imports are resolved like this:
 * 1. stub(specifier, tools): return a module to replace the import, e.g.
 *    tools.synthetic({default: () => api})
 * 2. specifiers ending with one of `real`: loaded from the file system,
 *    relative to the importing file (.js, .vue and index.js are tried)
 * 3. everything else becomes {default: {}}
 *
 * @param {{globals?: object, stub?: Function, real?: string[]}} options
 */
export function createLoader({globals = {}, stub = () => undefined, real = []} = {}) {
    const context = vm.createContext({console, setTimeout, URL, ...globals});
    const modules = new Map();

    const synthetic = values => new vm.SyntheticModule(Object.keys(values), function () {
        for (const [name, value] of Object.entries(values)) {
            this.setExport(name, value);
        }
    }, {context});

    function resolveFile(specifier, referrer) {
        const base = path.posix.join(path.posix.dirname(referrer), specifier);
        const candidates = [base, `${base}.js`, `${base}.vue`, `${base}/index.js`];
        const found = candidates.find(candidate => {
            const url = new URL(candidate, repoRoot);
            return fs.existsSync(url) && fs.statSync(url).isFile();
        });

        if (!found) {
            throw new Error(`Cannot resolve '${specifier}' from '${referrer}'.`);
        }

        return found;
    }

    /**
     * Create (but don't link) the module of a file. Modules are shared, so
     * a file imported from several places is evaluated once.
     *
     * @param {string} filename relative to the repository root
     */
    function getModule(filename) {
        if (modules.has(filename)) {
            return modules.get(filename);
        }

        let source = fs.readFileSync(new URL(filename, repoRoot), 'utf8');
        if (filename.endsWith('.vue')) {
            source = source.match(/<script>([\s\S]*?)<\/script>/)[1];
        }

        const module = new vm.SourceTextModule(source, {identifier: filename, context});
        modules.set(filename, module);

        return module;
    }

    /**
     * Resolve an import. node links the returned modules recursively.
     */
    function linker(specifier, referencingModule) {
        const referrer = referencingModule.identifier;
        const stubbed = stub(specifier, {synthetic, load, referrer});
        if (stubbed) {
            return stubbed;
        }

        if (real.some(suffix => specifier.endsWith(suffix))) {
            return getModule(resolveFile(specifier, referrer));
        }

        return synthetic({default: {}});
    }

    /**
     * Load, link and evaluate a file (with its imports)
     *
     * @param {string} filename relative to the repository root
     */
    async function load(filename) {
        const module = getModule(filename);

        if (module.status === 'unlinked') {
            await module.link(linker);
        }

        if (module.status === 'linked') {
            await module.evaluate();
        }

        return module;
    }

    /**
     * Load a file and return its exports.
     */
    async function importFile(filename) {
        return (await load(filename)).namespace;
    }

    return {context, load, importFile, synthetic};
}
