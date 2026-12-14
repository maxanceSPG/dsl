import type { Program } from '../language/generated/ast.js';
import chalk from 'chalk';
import { Command } from 'commander';
import { SheepLanguageLanguageMetaData } from '../language/generated/module.js';
import { createSheepLanguageServices } from '../language/sheep-language-module.js';
import { extractAstNode, extractDestinationAndName } from './cli-util.js';
import { generateJavaScript } from './generator.js';
import { SheepLanguageCompiler } from '../semantics/compiler.js';
import type { Program as VisitableProgram } from '../semantics/sheep-language-visitor.js';
import { NodeFileSystem } from 'langium/node';
import * as url from 'node:url';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
const __dirname = url.fileURLToPath(new URL('.', import.meta.url));

const packagePath = path.resolve(__dirname, '..', '..', 'package.json');
const packageContent = await fs.readFile(packagePath, 'utf-8');

export const generateAction = async (fileName: string, opts: GenerateOptions): Promise<void> => {
    const services = createSheepLanguageServices(NodeFileSystem).SheepLanguage;
    const program = await extractAstNode<Program>(fileName, services);
    const generatedFilePath = generateJavaScript(program, fileName, opts.destination);
    console.log(chalk.green(`JavaScript code generated successfully: ${generatedFilePath}`));
};

export type GenerateOptions = {
    destination?: string;
}

export const compileAction = async (fileName: string, opts: GenerateOptions): Promise<void> => {
    const services = createSheepLanguageServices(NodeFileSystem).SheepLanguage;
    // Parses and validates the file: exits with the list of errors if there are any
    const program = await extractAstNode<Program>(fileName, services);

    // The accept-weaver has added accept() to the nodes, hence the cast to the visitor type
    const code: string = new SheepLanguageCompiler().visitProgram(program as unknown as VisitableProgram);

    // The Arduino IDE requires 'xxx.ino' to be inside a folder named 'xxx'
    const data = extractDestinationAndName(fileName, opts.destination);
    const sketchDir = path.join(data.destination, data.name);
    const generatedFilePath = path.join(sketchDir, `${data.name}.ino`);
    await fs.mkdir(sketchDir, { recursive: true });
    await fs.writeFile(generatedFilePath, code);
    console.log(chalk.green(`Arduino code generated successfully: ${generatedFilePath}`));
};

export default function(): void {
    const program = new Command();

    program.version(JSON.parse(packageContent).version);

    const fileExtensions = SheepLanguageLanguageMetaData.fileExtensions.join(', ');
    program
        .command('generate')
        .argument('<file>', `source file (possible file extensions: ${fileExtensions})`)
        .option('-d, --destination <dir>', 'destination directory of generating')
        .description('generates JavaScript code that prints "Hello, {name}!" for each greeting in a source file')
        .action(generateAction);

    program
        .command('compile')
        .argument('<file>', `source file (possible file extensions: ${fileExtensions})`)
        .option('-d, --destination <dir>', 'destination directory of the Arduino sketch')
        .description('compiles a source file into an Arduino sketch (.ino) for the Omni4WD robot')
        .action(compileAction);

    program.parse(process.argv);
}
