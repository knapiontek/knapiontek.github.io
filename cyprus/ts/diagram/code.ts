// ts/diagram/code.ts: what the diagrams draw, read from the code by the TypeScript compiler
// (nothing listed by hand): each module (its contract in api/: its note, its operations, its
// types), each operation's parameters and result (their types of the contracts), whom an
// operation calls in another module (its code in src/), the data files each operation reads (a
// file's format named in its code), the libraries the code imports.

/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

/** an operation of a module: its name, its parameters and its result as written, the types of
    the contracts they name; whom it calls (module/operation), the formats it reads */
export interface Operation {
  readonly module: string;
  readonly name: string;
  readonly takes: readonly string[];
  readonly gives: readonly string[];
  readonly takesText: string;
  readonly givesText: string;
  readonly calls: readonly string[];
  readonly reads: readonly string[];
}

/** a type of a contract: its module, its name, its fields (none: a union, an alias), the types
    of the contracts its fields name */
export interface Contract {
  readonly module: string;
  readonly name: string;
  readonly fields: readonly string[];
  readonly refers: readonly string[];
}

/** a module: its path (house/assembly), its contract's note, what its code imports from
    another module and from a library, its operations, its types */
export interface Module {
  readonly path: string;
  readonly note: string;
  readonly imports: readonly string[];
  readonly libraries: readonly string[];
  /** the fields of its value (its operations and the groups of them: geometry's solid …) */
  readonly offers: readonly string[];
  readonly operations: readonly Operation[];
  readonly contracts: readonly Contract[];
}

/** the data files of a format: where they are (a pattern: room/*.scene.json), how many */
export interface DataFiles {
  readonly format: string;
  readonly pattern: string;
  readonly count: number;
}

export interface Code {
  readonly modules: readonly Module[];
  readonly data: readonly DataFiles[];
}

/** the folders of api/ and src/, a layer each, the lowest first */
export const FOLDERS: readonly string[] = ['core', 'library', 'room', 'house', 'app'];

/** the package an import names: three of three/addons/…, @scope/name of its own paths */
const packageOf = (specifier: string): string =>
  specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');

/** a type that is another's with its arguments (a list's, a promise's) */
const isReference = (type: ts.Type): type is ts.TypeReference => 'objectFlags' in type
  && typeof type.objectFlags === 'number' && (type.objectFlags & ts.ObjectFlags.Reference) !== 0;

const filesIn = (dir: string, ending: string): readonly string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter(name => name.endsWith(ending))
    .map(name => join(dir, name)).sort();

/** the data files by their format: each folder's files of a format as one pattern */
function dataOf(root: string): readonly DataFiles[] {
  const byFormat = new Map<string, string[]>();
  for (const file of filesIn(join(root, 'data'), '.json')) {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
    const format = typeof parsed === 'object' && parsed !== null && 'format' in parsed
      ? String(parsed.format) : undefined;
    if (format === undefined) throw new Error(`diagram: ${file}: no format`);
    byFormat.set(format, [...byFormat.get(format) ?? [], relative(join(root, 'data'), file)]);
  }
  return [...byFormat].map(([format, files]) => {
    const [first = ''] = files;
    const folder = first.includes('/') ? first.slice(0, first.lastIndexOf('/') + 1) : '';
    const name = first.slice(folder.length);
    const suffix = name.includes('.') && files.length > 1 ? name.slice(name.indexOf('.')) : '';
    const pattern = files.length > 1 ? `${folder}*${suffix || '.json'}` : first;
    return { format, pattern, count: files.length };
  }).sort((a, b) => a.pattern.localeCompare(b.pattern));
}

/** a contract's note: its header's words after "the contract of <module>:", to the first stop */
function noteOf(text: string): string {
  /* the header's paragraphs: its first, past "the contract of <module>"; types only: the next */
  const lines = text.split('\n');
  const comment = lines.slice(0, lines.findIndex(line => !line.startsWith('//')))
    .map(line => line.replace(/^\/\/\s?/, ''));
  const paragraphs = comment.join('\n').split(/\n\s*\n/).map(each => each.replace(/\s+/g, ' '));
  const [first = '', second = ''] = paragraphs;
  const own = first.replace(/^.*?the contract of [\w/]+[:,.]?\s*/, '');
  const said = own.startsWith('Types only') ? second : own;
  const stop = said.search(/[.;:](\s|$)/);
  return (stop < 0 ? said : said.slice(0, stop)).trim();
}

export function codeOf(root: string): Code {
  const ts_ = join(root, 'ts');
  const apis = FOLDERS.flatMap(folder => filesIn(join(ts_, 'api', folder), '.d.ts'));
  const sources = FOLDERS.flatMap(folder => filesIn(join(ts_, 'src', folder), '.ts'));
  const program = ts.createProgram([...apis, ...sources], {
    strict: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true
  });
  const checker = program.getTypeChecker();
  const data = dataOf(root);
  const formats = new Set(data.map(each => each.format));
  const moduleOfFile = (file: string, base: string): string =>
    relative(join(ts_, base), file).replace(/\.d\.ts$|\.ts$/, '');

  /* the types of the contracts: by their declaration's file */
  const contractModule = (symbol: ts.Symbol | undefined): string | undefined => {
    const declaration = symbol?.declarations?.[0];
    const file = declaration?.getSourceFile().fileName;
    return file !== undefined && file.startsWith(join(ts_, 'api')) ? moduleOfFile(file, 'api')
      : undefined;
  };
  /** the types of the contracts a type names, at its top (through a list, a promise, a union,
      a map's values): not into their fields */
  const named = (type: ts.Type, seen = new Set<ts.Type>()): readonly string[] => {
    if (seen.has(type)) return [];
    seen.add(type);
    const symbol = type.aliasSymbol ?? type.getSymbol();
    const own = contractModule(symbol) !== undefined && symbol !== undefined
      && !/^__/.test(symbol.getName()) && !(type.flags & ts.TypeFlags.TypeParameter)
      ? [symbol.getName()] : [];
    if (own.length) return own;
    if (type.isUnion() || type.isIntersection()) {
      return type.types.flatMap(each => named(each, seen));
    }
    const args = isReference(type) ? checker.getTypeArguments(type) : [];
    const awaited = checker.getAwaitedType(type);
    const promised = awaited !== undefined && awaited !== type ? [awaited] : [];
    const index = checker.getIndexInfosOfType(type).map(info => info.type);
    return [...args, ...promised, ...index].flatMap(each => named(each, seen));
  };

  const modules: Module[] = [];
  for (const api of apis) {
    const path = moduleOfFile(api, 'api');
    const source = program.getSourceFile(api);
    if (source === undefined) continue;
    const contracts: Contract[] = [];
    for (const statement of source.statements) {
      if (!ts.isInterfaceDeclaration(statement) && !ts.isTypeAliasDeclaration(statement)) continue;
      const type = checker.getTypeAtLocation(statement.name);
      const fields = ts.isInterfaceDeclaration(statement)
        ? statement.members.flatMap(member => (member.name ? [member.name.getText()] : [])) : [];
      const refers = new Set<string>();
      for (const property of checker.getPropertiesOfType(type)) {
        for (const each of named(checker.getTypeOfSymbol(property))) refers.add(each);
      }
      refers.delete(statement.name.text);
      contracts.push({ module: path, name: statement.name.text, fields, refers: [...refers] });
    }
    /* its code: the module's value (export const x: Its = { … }), each operation's function */
    const file = sources.find(each => moduleOfFile(each, 'src') === path);
    const code = file === undefined ? undefined : program.getSourceFile(file);
    const operations: Operation[] = [];
    const offers: string[] = [];
    const imports = new Set<string>();
    const libraries = new Set<string>();
    if (code !== undefined) {
      /* the file's functions and constants: by name, by their declaration */
      const functions = new Map<string, ts.Node>();
      const bodies = new Map<ts.Node, ts.Node>();
      for (const statement of code.statements) {
        if (ts.isFunctionDeclaration(statement) && statement.name) {
          functions.set(statement.name.text, statement);
          bodies.set(statement, statement);
        }
        if (ts.isVariableStatement(statement)) {
          for (const declaration of statement.declarationList.declarations) {
            if (ts.isIdentifier(declaration.name) && declaration.initializer) {
              functions.set(declaration.name.text, declaration.initializer);
              bodies.set(declaration, declaration.initializer);
            }
          }
        }
        if (ts.isImportDeclaration(statement) && !statement.importClause?.isTypeOnly
          && ts.isStringLiteral(statement.moduleSpecifier)) {
          const from = statement.moduleSpecifier.text;
          if (from.startsWith('.')) {
            imports.add(relative(join(ts_, 'src'), join(code.fileName, '..', from))
              .replace(/\.js$/, ''));
          } else libraries.add(packageOf(from));
        }
      }
      /* a library imported when needed: import('xlsx') */
      const later = (node: ts.Node): void => {
        if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
          const [first] = node.arguments;
          if (first && ts.isStringLiteral(first) && !first.text.startsWith('.')) {
            libraries.add(packageOf(first.text));
          }
        }
        ts.forEachChild(node, later);
      };
      later(code);
      /** a call of core/json's read or file, or of a function of this file that makes one */
      const readsFile = (call: ts.CallExpression): boolean => {
        const callee = call.expression.getText();
        if (callee === 'json.read' || callee === 'json.file' || readers.has(callee)) return true;
        /* a function of its own, inside another, that makes one */
        const declaration = ts.isIdentifier(call.expression)
          ? checker.getSymbolAtLocation(call.expression)?.valueDeclaration : undefined;
        let found = false;
        const look = (each: ts.Node): void => {
          if (ts.isCallExpression(each) && ['json.read', 'json.file']
            .includes(each.expression.getText())) found = true;
          ts.forEachChild(each, look);
        };
        if (declaration !== undefined && declaration.getSourceFile() === code) look(declaration);
        return found;
      };
      const readers = new Set<string>();
      for (const [name, body] of functions) {
        let found = false;
        const look = (each: ts.Node): void => {
          if (ts.isCallExpression(each) && ['json.read', 'json.file']
            .includes(each.expression.getText())) found = true;
          ts.forEachChild(each, look);
        };
        look(body);
        if (found) readers.add(name);
      }
      /** a format named: a text, or a constant of one */
      const formatOf = (node: ts.Node): string | undefined => {
        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
          return formats.has(node.text) ? node.text : undefined;
        }
        if (!ts.isIdentifier(node)) return undefined;
        const value = checker.getSymbolAtLocation(node)?.valueDeclaration;
        return value !== undefined && ts.isVariableDeclaration(value) && value.initializer
          && ts.isStringLiteral(value.initializer) && formats.has(value.initializer.text)
          ? value.initializer.text : undefined;
      };
      /** what a piece of code reads and whom it calls, with the functions of its file it calls */
      const reach = (node: ts.Node, seen: Set<ts.Node>, reads: Set<string>,
        calls: Set<string>): void => {
        if (seen.has(node)) return;
        seen.add(node);
        const visit = (each: ts.Node): void => {
          if (ts.isCallExpression(each) && readsFile(each)) {
            for (const argument of each.arguments) {
              const format = formatOf(argument);
              if (format !== undefined) reads.add(format);
            }
          }
          if (ts.isIdentifier(each) && !(ts.isPropertyAccessExpression(each.parent)
            && each.parent.name === each)) {
            /* a function or a constant of this file it names: what that reads and calls too */
            const symbol = ts.isShorthandPropertyAssignment(each.parent)
              ? checker.getShorthandAssignmentValueSymbol(each.parent)
              : checker.getSymbolAtLocation(each);
            const declaration = symbol?.valueDeclaration;
            const local = declaration === undefined ? undefined : bodies.get(declaration);
            if (local !== undefined && local !== node) reach(local, seen, reads, calls);
          }
          if (ts.isPropertyAccessExpression(each) && ts.isCallExpression(each.parent)
            && each.parent.expression === each) {
            const symbol = checker.getSymbolAtLocation(each.expression);
            const target = symbol !== undefined && symbol.flags & ts.SymbolFlags.Alias
              ? checker.getAliasedSymbol(symbol) : symbol;
            const declared = target?.valueDeclaration?.getSourceFile().fileName;
            if (declared !== undefined && declared.startsWith(join(ts_, 'src'))
              && declared !== code.fileName) {
              calls.add(`${moduleOfFile(declared, 'src')}/${each.name.text}`);
            }
          }
          ts.forEachChild(each, visit);
        };
        visit(node);
      };
      for (const statement of code.statements) {
        if (!ts.isVariableStatement(statement)
          || !statement.modifiers?.some(each => each.kind === ts.SyntaxKind.ExportKeyword)) {
          continue;
        }
        for (const declaration of statement.declarationList.declarations) {
          if (!declaration.type || !declaration.initializer
            || !ts.isObjectLiteralExpression(declaration.initializer)) continue;
          const its = checker.getTypeAtLocation(declaration.type);
          if (contractModule(its.getSymbol()) !== path) continue;
          for (const property of checker.getPropertiesOfType(its)) {
            offers.push(property.getName());
            const signature = checker.getSignaturesOfType(
              checker.getTypeOfSymbol(property), ts.SignatureKind.Call)[0];
            if (signature === undefined) continue;
            const given = declaration.initializer.properties.find(each =>
              each.name?.getText() === property.getName());
            const reads = new Set<string>();
            const calls = new Set<string>();
            if (given !== undefined) reach(given, new Set(), reads, calls);
            const params = signature.getParameters();
            operations.push({
              module: path, name: property.getName(),
              takes: [...new Set(params.flatMap(param => named(checker.getTypeOfSymbol(param))))],
              gives: named(signature.getReturnType()),
              takesText: params.map(param => param.getName()).join(', '),
              givesText: checker.typeToString(signature.getReturnType()),
              calls: [...calls].filter(each => !each.startsWith('core/')), reads: [...reads]
            });
          }
        }
      }
    }
    modules.push({ path, note: noteOf(source.getFullText()), imports: [...imports].sort(),
      libraries: [...libraries].sort(), offers, operations, contracts });
  }
  return { modules, data };
}
