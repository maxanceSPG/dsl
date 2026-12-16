import { EmptyFileSystem, URI, type LangiumDocument } from 'langium';
import { startLanguageServer } from 'langium/lsp';
import { BrowserMessageReader, BrowserMessageWriter, createConnection } from 'vscode-languageserver/browser.js';
import { createSheepLanguageServices } from './sheep-language-module.js';
import type { Program } from '../semantics/sheep-language-visitor.js';
import { SheepLanguageInterpreter } from '../semantics/interpreter.js';
import { serializeScene } from '../web/simulator/scene.js';

declare const self: DedicatedWorkerGlobalScope;

const messageReader = new BrowserMessageReader(self);
const messageWriter = new BrowserMessageWriter(self);

const connection = createConnection(messageReader, messageWriter);

const { shared } = createSheepLanguageServices({ connection, ...EmptyFileSystem });

startLanguageServer(shared);

function getDocumentErrors(document: LangiumDocument | undefined): string[] {
    if (!document) {
        return ['Document not found in language server.'];
    }
    const diagnostics = document.diagnostics ?? [];
    const errors = diagnostics
        .filter((d) => d.severity === 1)
        .map((d) => {
            const line = d.range.start.line + 1;
            const col = d.range.start.character + 1;
            return `Line ${line}:${col} — ${d.message}`;
        });
    if (errors.length === 0) {
        for (const err of document.parseResult.lexerErrors) {
            errors.push(`Lexer error: ${err.message}`);
        }
        for (const err of document.parseResult.parserErrors) {
            errors.push(`Parser error: ${err.message}`);
        }
    }
    return errors;
}

function getModelFromUri(uri: string): Program | undefined {
    const document = shared.workspace.LangiumDocuments.getDocument(URI.parse(uri));
    if (document && getDocumentErrors(document).length === 0) {
        return document.parseResult.value as unknown as Program;
    }
    return undefined;
}

connection.onNotification('custom/hello', (_uri: string) => {
    connection.sendNotification('custom/hello', 'World');
});

connection.onNotification('custom/validate', (uri: string) => {
    const document = shared.workspace.LangiumDocuments.getDocument(URI.parse(uri));
    const errors = getDocumentErrors(document);
    connection.sendNotification('custom/validate', errors);
});

connection.onNotification('custom/execute', (uri: string) => {
    const document = shared.workspace.LangiumDocuments.getDocument(URI.parse(uri));
    const errors = getDocumentErrors(document);
    if (errors.length > 0) {
        connection.sendNotification('custom/executeError', errors);
        return;
    }

    const model = getModelFromUri(uri);
    if (!model) {
        connection.sendNotification('custom/executeError', ['Unable to obtain a valid AST for the current program.']);
        return;
    }

    try {
        const interpreter = new SheepLanguageInterpreter();
        const scene = interpreter.visitProgram(model);
        connection.sendNotification('custom/execute', serializeScene(scene));
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        connection.sendNotification('custom/executeError', [`Runtime error: ${message}`]);
    }
});
