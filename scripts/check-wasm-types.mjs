import fs from "node:fs";

const GENERATED = "wasm-lib/pkg/wasm_lib.d.ts";
const MANUAL = "src/types/wasm-lib.d.ts";

if (!fs.existsSync(GENERATED)) {
    console.log(
        "check-wasm-types: пропуск — wasm-lib/pkg не сгенерирован (npm run wasm)",
    );
    process.exit(0);
}

function normalize(value) {
    return value
        .replace(/\s+/g, " ")
        .replace(/\bany\b/g, "unknown")
        .trim();
}

function parseFunctions(source) {
    const result = new Map();
    const re = /export\s+function\s+(\w+)\s*\(([\s\S]*?)\)\s*:\s*([^;]+);/g;
    let match;
    while ((match = re.exec(source)) !== null) {
        const [, name, params, returns] = match;
        result.set(name, `${normalize(params)} => ${normalize(returns)}`);
    }
    return result;
}

function parseTypes(source) {
    const result = new Set();
    const re = /export\s+(?:interface|type)\s+(\w+)/g;
    let match;
    while ((match = re.exec(source)) !== null) {
        result.add(match[1]);
    }
    return result;
}

const generatedSource = fs.readFileSync(GENERATED, "utf8");
const manualSource = fs.readFileSync(MANUAL, "utf8");

const generatedFunctions = parseFunctions(generatedSource);
const manualFunctions = parseFunctions(manualSource);
const generatedTypes = parseTypes(generatedSource);
const manualTypes = parseTypes(manualSource);

const errors = [];

for (const [name, signature] of generatedFunctions) {
    if (!manualFunctions.has(name)) {
        errors.push(`отсутствует функция: ${name}`);
    } else if (manualFunctions.get(name) !== signature) {
        errors.push(
            `не совпадает сигнатура ${name}:\n  эталон: ${signature}\n  ручной: ${manualFunctions.get(name)}`,
        );
    }
}
for (const name of manualFunctions.keys()) {
    if (!generatedFunctions.has(name)) {
        errors.push(`лишняя функция в ручном описании: ${name}`);
    }
}

for (const name of generatedTypes) {
    if (!manualTypes.has(name)) {
        errors.push(`отсутствует тип: ${name}`);
    }
}
for (const name of manualTypes) {
    if (!generatedTypes.has(name)) {
        errors.push(`лишний тип в ручном описании: ${name}`);
    }
}

if (errors.length > 0) {
    console.error("check-wasm-types: ручное описание устарело:");
    for (const error of errors) {
        console.error(`- ${error}`);
    }
    process.exit(1);
}

console.log(
    `check-wasm-types: ok (${generatedFunctions.size} функций, ${generatedTypes.size} типов)`,
);
