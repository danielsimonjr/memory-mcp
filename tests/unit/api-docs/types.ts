/**
 * Reads the Common Types section of docs/architecture/API.md and derives the same types from the library.
 *
 * The section shows the types `Entity`, `Relation` and `RelationProperties` of `@danielsimonjr/memoryjs`.
 * Both sides reduce a type to a map from a key name to canonical type text. The key name ends with `?` for an
 * optional key. The canonical text compares leaf types, literal unions, arrays and nested objects.
 * The text does not hold a comment, a line break or an alias name for a union.
 * An interface keeps its name, so `properties?: RelationProperties` compares as a name.
 */
import path from 'node:path';
import ts from 'typescript6';

export const COMMON_TYPES = ['Entity', 'Relation', 'RelationProperties'] as const;
export type CommonTypeName = (typeof COMMON_TYPES)[number];

/** A map from `key` or `key?` to the canonical type text. */
export type KeyMap = Record<string, string>;

const PROBE = `import type { ${COMMON_TYPES.join(', ')} } from '@danielsimonjr/memoryjs';
${COMMON_TYPES.map((n) => `export type Probe${n} = ${n};`).join('\n')}
`;

// ---------- the document ----------

/** The text of the first fenced block under `### <name>` in the section `## Common Types`. */
export function readCommonTypeBlock(markdown: string, name: string): string | null {
  const lines = markdown.split(/\r?\n/);
  let inSection = false;
  let inType = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^## /.test(lines[i])) {
      inSection = /^## Common Types\s*$/.test(lines[i]);
      inType = false;
      continue;
    }
    if (!inSection) continue;
    const heading = /^### (.+?)\s*$/.exec(lines[i]);
    if (heading) {
      inType = heading[1] === name;
      continue;
    }
    if (!inType || !/^```/.test(lines[i])) continue;
    const body: string[] = [];
    for (let j = i + 1; j < lines.length && !/^```/.test(lines[j]); j++) body.push(lines[j]);
    return body.join('\n');
  }
  return null;
}

/** The text of the section `## Common Types`, or null when the section is missing. */
export function readCommonTypesSection(markdown: string): string | null {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((l) => /^## Common Types\s*$/.test(l));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && /^## /.test(l));
  if (end < 0) end = lines.length;
  return lines.slice(start, end).join('\n');
}

/** Reduces the type text of one block (an object type) to a KeyMap. */
export function keyMapOfBlock(text: string): KeyMap {
  const source = ts.createSourceFile('block.ts', `type __T = ${text}\n;`, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  const diagnostics = (source as unknown as { parseDiagnostics: ts.Diagnostic[] }).parseDiagnostics;
  if (diagnostics.length) throw new Error(`the block does not parse: ${diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')).join('; ')}`);
  const alias = source.statements.find(ts.isTypeAliasDeclaration);
  if (!alias || !ts.isTypeLiteralNode(alias.type)) throw new Error('the block is not one object type');
  return membersOfLiteral(alias.type);
}

function membersOfLiteral(node: ts.TypeLiteralNode): KeyMap {
  const map: KeyMap = {};
  for (const member of node.members) {
    if (!ts.isPropertySignature(member) || !member.type) throw new Error(`unsupported member: ${member.getText()}`);
    const name = member.name.getText();
    map[name + (member.questionToken ? '?' : '')] = canonOfNode(member.type);
  }
  return map;
}

const objectText = (map: KeyMap): string =>
  `{${Object.keys(map)
    .sort()
    .map((k) => `${k}:${map[k]}`)
    .join(';')}}`;

const wrapUnion = (t: string): string => (t.includes(' | ') ? `(${t})` : t);

function canonUnion(members: string[]): string {
  return [...new Set(members.flatMap((m) => m.split(' | ')))].sort().join(' | ');
}

function canonOfNode(node: ts.TypeNode): string {
  if (ts.isParenthesizedTypeNode(node)) return canonOfNode(node.type);
  if (ts.isArrayTypeNode(node)) return `${wrapUnion(canonOfNode(node.elementType))}[]`;
  if (ts.isUnionTypeNode(node)) return canonUnion(node.types.map(canonOfNode));
  if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return `'${node.literal.text}'`;
  if (ts.isTypeLiteralNode(node)) return objectText(membersOfLiteral(node));
  if (ts.isTypeReferenceNode(node)) {
    const name = node.typeName.getText();
    const args = node.typeArguments ?? [];
    if (name === 'Array' && args.length === 1) return `${wrapUnion(canonOfNode(args[0]))}[]`;
    if (name === 'Record') return `Record<${args.map(canonOfNode).join(',')}>`;
    return name;
  }
  switch (node.kind) {
    case ts.SyntaxKind.StringKeyword:
      return 'string';
    case ts.SyntaxKind.NumberKeyword:
      return 'number';
    case ts.SyntaxKind.BooleanKeyword:
      return 'boolean';
    case ts.SyntaxKind.UnknownKeyword:
      return 'unknown';
    default:
      return `unsupported(${node.getText()})`;
  }
}

// ---------- the library ----------

/** The key maps of the three types, from the type checker of the project. */
export function deriveLibraryTypes(root: string, tsconfig = 'tsconfig.json'): Record<CommonTypeName, KeyMap> {
  const configPath = path.join(root, tsconfig);
  const read = ts.readConfigFile(configPath, ts.sys.readFile);
  if (read.error) throw new Error(ts.flattenDiagnosticMessageText(read.error.messageText, '\n'));
  const config = ts.parseJsonConfigFileContent(read.config, ts.sys, root, undefined, configPath);
  const probePath = path.join(root, '__api_types_probe.ts').replace(/\\/g, '/');
  const host = ts.createCompilerHost({ ...config.options, rootDir: root });
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (fileName, languageVersion, ...rest) =>
    fileName.replace(/\\/g, '/') === probePath ? ts.createSourceFile(fileName, PROBE, languageVersion, true) : getSourceFile(fileName, languageVersion, ...rest);
  const program = ts.createProgram({ rootNames: [probePath], options: { ...config.options, noEmit: true, rootDir: root }, host });
  const checker = program.getTypeChecker();
  const file = program.getSourceFile(probePath);
  if (!file) throw new Error('the probe file is not in the program');
  const errors = ts.getPreEmitDiagnostics(program, file).map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' '));
  if (errors.length) throw new Error(`the probe does not compile: ${errors.join('; ')}`);

  const result = {} as Record<CommonTypeName, KeyMap>;
  for (const name of COMMON_TYPES) {
    const alias = file.statements.find((s): s is ts.TypeAliasDeclaration => ts.isTypeAliasDeclaration(s) && s.name.text === `Probe${name}`);
    if (!alias) throw new Error(`no probe alias for ${name}`);
    result[name] = membersOfType(checker, checker.getTypeFromTypeNode(alias.type), alias);
  }
  return result;
}

function membersOfType(checker: ts.TypeChecker, type: ts.Type, at: ts.Node): KeyMap {
  const map: KeyMap = {};
  for (const symbol of checker.getPropertiesOfType(type)) {
    const optional = (symbol.flags & ts.SymbolFlags.Optional) !== 0;
    map[symbol.name + (optional ? '?' : '')] = canonOfType(checker, checker.getTypeOfSymbolAtLocation(symbol, at), at);
  }
  return map;
}

function canonOfType(checker: ts.TypeChecker, type: ts.Type, at: ts.Node): string {
  const F = ts.TypeFlags;
  if (type.flags & F.StringLiteral) return `'${(type as ts.StringLiteralType).value}'`;
  if (type.flags & F.StringLike) return 'string';
  if (type.flags & F.NumberLike) return 'number';
  if (type.flags & F.BooleanLike) return 'boolean';
  if (type.flags & F.Unknown) return 'unknown';
  if (type.isUnion()) {
    // `undefined` is dropped: the key name already carries the `?`.
    return canonUnion(type.types.filter((t) => !(t.flags & F.Undefined)).map((t) => canonOfType(checker, t, at)));
  }
  if (checker.isArrayType(type)) {
    const el = checker.getTypeArguments(type as ts.TypeReference)[0];
    return `${wrapUnion(canonOfType(checker, el, at))}[]`;
  }
  if (type.aliasSymbol?.name === 'Record' && type.aliasTypeArguments) {
    return `Record<${type.aliasTypeArguments.map((t) => canonOfType(checker, t, at)).join(',')}>`;
  }
  const symbol = type.symbol;
  if (symbol && symbol.flags & ts.SymbolFlags.Interface) return symbol.name;
  return objectText(membersOfType(checker, type, at));
}
