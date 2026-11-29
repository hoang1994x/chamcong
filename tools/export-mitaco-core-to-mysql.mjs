import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const TARGET_TABLES = new Set([
  'CONGTY',
  'KHUVUC',
  'PHONGBAN',
  'CHUCVU',
  'MAYCHAMCONG',
  'NHANVIEN',
  'CheckInOutTemp',
  'CheckInOut',
]);

function parseArgs(argv) {
  const args = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];

    if (!token.startsWith('--')) {
      continue;
    }

    const key = token.slice(2);
    const value = argv[i + 1];

    if (!value || value.startsWith('--')) {
      args[key] = true;
      continue;
    }

    args[key] = value;
    i += 1;
  }

  return args;
}

function ensureParentDirectory(filePath) {
  fs.mkdirSync(path.dirname(filePath), {
    recursive: true,
  });
}

function detectInputEncoding(inputPath) {
  const fileHandle = fs.openSync(inputPath, 'r');
  const bom = Buffer.alloc(2);

  try {
    fs.readSync(fileHandle, bom, 0, 2, 0);
  } finally {
    fs.closeSync(fileHandle);
  }

  if (bom[0] === 0xff && bom[1] === 0xfe) {
    return 'utf16le';
  }

  return 'utf8';
}

function extractInsertParts(line) {
  const prefix = 'INSERT [dbo].[';

  if (!line.startsWith(prefix)) {
    return null;
  }

  const tableEndIndex = line.indexOf(']', prefix.length);

  if (tableEndIndex === -1) {
    return null;
  }

  const tableName = line.slice(prefix.length, tableEndIndex);
  const columnsStartIndex = line.indexOf('(', tableEndIndex);
  const valuesMarker = ') VALUES (';
  const valuesMarkerIndex = line.indexOf(valuesMarker, columnsStartIndex);

  if (columnsStartIndex === -1 || valuesMarkerIndex === -1 || !line.endsWith(')')) {
    return null;
  }

  const columnsSection = line.slice(columnsStartIndex + 1, valuesMarkerIndex);
  const valuesSection = line.slice(valuesMarkerIndex + valuesMarker.length, -1);

  return {
    tableName,
    columnsSection,
    valuesSection,
  };
}

function parseColumns(columnsSection) {
  const columns = [];
  const pattern = /\[([^\]]+)\]/gu;

  for (const match of columnsSection.matchAll(pattern)) {
    columns.push(match[1]);
  }

  return columns;
}

function splitTopLevelValues(valuesSection) {
  const values = [];
  let current = '';
  let depth = 0;
  let inString = false;

  for (let index = 0; index < valuesSection.length; index += 1) {
    const character = valuesSection[index];

    if (inString) {
      current += character;

      if (character === '\'') {
        if (valuesSection[index + 1] === '\'') {
          current += valuesSection[index + 1];
          index += 1;
        } else {
          inString = false;
        }
      }

      continue;
    }

    if (character === '\'') {
      inString = true;
      current += character;
      continue;
    }

    if (character === '(') {
      depth += 1;
      current += character;
      continue;
    }

    if (character === ')') {
      depth -= 1;
      current += character;
      continue;
    }

    if (character === ',' && depth === 0) {
      values.push(current.trim());
      current = '';
      continue;
    }

    current += character;
  }

  if (current.trim().length > 0) {
    values.push(current.trim());
  }

  return values;
}

function pad(value, size = 2) {
  return String(value).padStart(size, '0');
}

function formatSqlServerDateTime(hexValue) {
  const cleaned = hexValue.replace(/^0x/iu, '');

  if (cleaned.length !== 16) {
    throw new Error(`Unsupported SQL Server datetime payload: ${hexValue}`);
  }

  const days = Number.parseInt(cleaned.slice(0, 8), 16);
  const ticks = Number.parseInt(cleaned.slice(8, 16), 16);
  const milliseconds = Math.round((ticks * 1000) / 300);
  const baseUtc = Date.UTC(1900, 0, 1, 0, 0, 0, 0);
  const date = new Date(baseUtc + days * 24 * 60 * 60 * 1000 + milliseconds);

  return [
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`,
    `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}.${pad(date.getUTCMilliseconds(), 3)}`,
  ].join(' ');
}

function convertValue(rawValue) {
  const value = rawValue.trim();

  if (/^NULL$/iu.test(value)) {
    return 'NULL';
  }

  const dateTimeMatch = value.match(/^CAST\((0x[0-9A-F]+) AS DateTime\)$/iu);

  if (dateTimeMatch) {
    return `'${formatSqlServerDateTime(dateTimeMatch[1])}'`;
  }

  const binaryMatch = value.match(/^0x([0-9A-F]*)$/iu);

  if (binaryMatch) {
    return `X'${binaryMatch[1]}'`;
  }

  if (/^N'.*'$/su.test(value)) {
    return value.slice(1);
  }

  if (/^'.*'$/su.test(value)) {
    return value;
  }

  if (/^-?\d+(?:\.\d+)?$/u.test(value)) {
    return value;
  }

  return value;
}

function createSummaryTemplate() {
  return {
    sourceDatabase: 'MITACOSQL',
    sourceDialect: 'sqlserver',
    targetDialect: 'mysql',
    generatedAt: new Date().toISOString(),
    tables: {
      CONGTY: 0,
      KHUVUC: 0,
      PHONGBAN: 0,
      CHUCVU: 0,
      MAYCHAMCONG: 0,
      NHANVIEN: 0,
      CheckInOutTemp: 0,
      CheckInOut: 0,
    },
  };
}

async function convertFile(inputPath, outputPath, summaryPath) {
  const summary = createSummaryTemplate();
  const inputEncoding = detectInputEncoding(inputPath);

  summary.sourcePath = inputPath;
  summary.sourceEncoding = inputEncoding;
  summary.outputPath = outputPath;

  ensureParentDirectory(outputPath);
  ensureParentDirectory(summaryPath);

  const outputStream = fs.createWriteStream(outputPath, {
    encoding: 'utf8',
  });

  outputStream.write('-- Generated from SQL Server dump for core attendance tables\n');
  outputStream.write('-- Source database: MITACOSQL\n');
  outputStream.write(`-- Source file: ${inputPath}\n`);
  outputStream.write(`-- Source encoding: ${inputEncoding}\n`);
  outputStream.write(`-- Generated at: ${summary.generatedAt}\n\n`);
  outputStream.write('USE `mitacosql`;\n');
  outputStream.write('SET NAMES utf8mb4;\n');
  outputStream.write('SET FOREIGN_KEY_CHECKS = 0;\n\n');

  const readStream = fs.createReadStream(inputPath, {
    encoding: inputEncoding,
  });
  const lineReader = readline.createInterface({
    input: readStream,
    crlfDelay: Infinity,
  });

  for await (const rawLine of lineReader) {
    const line = rawLine.replace(/^\uFEFF/u, '');
    const insertParts = extractInsertParts(line);

    if (!insertParts || !TARGET_TABLES.has(insertParts.tableName)) {
      continue;
    }

    const columns = parseColumns(insertParts.columnsSection);
    const values = splitTopLevelValues(insertParts.valuesSection).map(convertValue);

    if (columns.length !== values.length) {
      throw new Error(
        `Column/value mismatch for table ${insertParts.tableName}: ${columns.length} columns vs ${values.length} values.`,
      );
    }

    const columnSql = columns.map((column) => `\`${column}\``).join(', ');
    const valueSql = values.join(', ');

    outputStream.write(
      `INSERT INTO \`${insertParts.tableName}\` (${columnSql}) VALUES (${valueSql});\n`,
    );

    summary.tables[insertParts.tableName] += 1;
  }

  outputStream.write('\nSET FOREIGN_KEY_CHECKS = 1;\n');
  outputStream.end();

  await new Promise((resolve, reject) => {
    outputStream.on('finish', resolve);
    outputStream.on('error', reject);
  });

  fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');

  return summary;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const inputPath = args.input;
  const outputPath = args.output ?? path.resolve('mysql', 'mitacosql-core-data.sql');
  const summaryPath = args.summary ?? path.resolve('mysql', 'mitacosql-core-summary.json');

  if (!inputPath) {
    throw new Error(
      'Missing required --input argument. Example: --input "C:\\path\\script.sql"',
    );
  }

  const summary = await convertFile(
    path.resolve(inputPath),
    path.resolve(outputPath),
    path.resolve(summaryPath),
  );

  console.log(`Converted core tables to MySQL SQL: ${path.resolve(outputPath)}`);
  console.log(`Summary written to: ${path.resolve(summaryPath)}`);
  console.log(JSON.stringify(summary.tables, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
