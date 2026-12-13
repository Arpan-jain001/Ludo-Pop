
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Resolve paths consistently on Windows and Linux.
const nativeDir = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(nativeDir, '..');

mkdirSync(nativeDir, { recursive: true });

// Build and render existing React artwork.
const result = await build({
  stdin: {
    contents: `
      import { renderToStaticMarkup as render } from 'react-dom/server';
      import Token from './game/app/Token';
      import { Snake } from './game/app/Extras';
      import { Modes, Fair } from './game/app/Festival';
      import { Garden } from './game/app/Club';

      module.exports = {
        tokens: [0, 1, 2, 3].map(
          skin => render(<Token skin={skin} />)
        ),
        snake: render(<Snake g={{ p: [] }} />),
        modes: render(<Modes />),
        fair: render(<Fair />),
        garden: render(<Garden />)
      };
    `,
    loader: 'jsx',
    resolveDir: frontendDir
  },
  absWorkingDir: frontendDir,
  platform: 'node',
  format: 'cjs',
  packages: 'external',
  jsx: 'automatic',
  bundle: true,
  write: false
});

// Execute the generated artwork module.
const mod = { exports: {} };

new Function(
  'require',
  'module',
  result.outputFiles[0].text
)(createRequire(import.meta.url), mod);

const art = mod.exports;

// Extract SVG artwork and normalize XML namespaces.
const svg = (markup = '') => {
  return [...markup.matchAll(/<svg\b.*?<\/svg>/gs)]
    .map(match => {
      let image = match[0];

      // Add SVG namespace if missing.
      if (!/^<svg\b[^>]*\sxmlns=/.test(image)) {
        image = image.replace(
          '<svg',
          '<svg xmlns="http://www.w3.org/2000/svg"'
        );
      }

      // Add xlink namespace if missing.
      if (!/^<svg\b[^>]*\sxmlns:xlink=/.test(image)) {
        image = image.replace(
          '<svg',
          '<svg xmlns:xlink="http://www.w3.org/1999/xlink"'
        );
      }

      // Normalize internal SVG references.
      image = image.replace(/\shref="#/g, ' xlink:href="#');

      return image;
    });
};

// FIX: Extract actual mode artwork only.
// Exclude ChevronRight and other navigation SVG icons.
const allModeSvgs = svg(art.modes);

const modeSvgs = allModeSvgs.filter(image => {
  const openingTag = image.match(/^<svg\b[^>]*>/)?.[0] || '';

  const className = openingTag.match(
    /\sclass=["']([^"']*)["']/
  )?.[1] || '';

  return className.split(/\s+/).includes('modeArt');
});

// Prepare native artwork.
const data = {
  tokens: art.tokens.map(markup => svg(markup)[0]),

  snake: svg(art.snake)[0]?.replace(
    /<text\b[^>]*>.*?<\/text>/gs,
    ''
  ),

  modes: modeSvgs,

  fair: svg(art.fair)[0],

  garden: svg(art.garden)[0]
};

// Artwork diagnostics.
console.log('\nNative artwork validation:');

console.log(`Token artwork: ${data.tokens.filter(Boolean).length}/4`);
console.log(`Total mode SVGs: ${allModeSvgs.length}`);
console.log(`Selected mode artwork: ${data.modes.length}/4`);
console.log(`Snake artwork: ${data.snake ? 'OK' : 'MISSING'}`);
console.log(`Fair artwork: ${data.fair ? 'OK' : 'MISSING'}`);
console.log(`Garden artwork: ${data.garden ? 'OK' : 'MISSING'}`);

// Validate all required artwork.
const errors = [];

if (data.tokens.length !== 4 || data.tokens.some(token => !token)) {
  errors.push('Expected 4 token artworks');
}

if (data.modes.length !== 4) {
  errors.push(
    `Expected 4 mode artworks, found ${data.modes.length}`
  );
}

if (!data.snake) {
  errors.push('Snake artwork is missing');
}

if (!data.fair) {
  errors.push('Fair artwork is missing');
}

if (!data.garden) {
  errors.push('Garden artwork is missing');
}

if (errors.length > 0) {
  throw new Error(
    `Missing native artwork:\n${errors.join('\n')}`
  );
}

// Save native artwork.
writeFileSync(
  path.join(nativeDir, 'art.json'),
  JSON.stringify(data)
);

console.log('Native art.json generated successfully.');

// Generate synthesized audio files.
// Avoid running Web Audio oscillators during native gameplay.
function cue(name, seconds, note) {
  const rate = 22050;
  const n = Math.round(seconds * rate);
  const b = Buffer.alloc(44 + n * 2);

  // WAV header.
  b.write('RIFF');
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);

  // Generate PCM samples safely.
  for (let i = 0; i < n; i++) {
    const sample = Math.round(11000 * note(i / rate));

    const clampedSample = Math.max(
      -32768,
      Math.min(32767, sample)
    );

    b.writeInt16LE(clampedSample, 44 + i * 2);
  }

  writeFileSync(
    path.join(nativeDir, `${name}.wav`),
    b
  );

  console.log(`Generated ${name}.wav`);
}

// Synthesized arpeggio generator.
const arpeggio = (notes, step) => t =>
  Math.sin(
    2 *
    Math.PI *
    notes[Math.floor(t / step) % notes.length] *
    (t % step)
  ) *
  Math.exp(-5 * (t % step) / step);

// Preserve existing game sound effects.
cue('step', 0.09, arpeggio([440], 0.09));

cue(
  'cheer',
  0.72,
  arpeggio([523, 659, 784, 1047], 0.18)
);

cue(
  'climb',
  0.7,
  arpeggio([350, 393, 441, 495, 556, 624, 700], 0.1)
);

cue(
  'slide',
  0.7,
  t =>
    Math.sin(t * (5000 - t * 3200)) *
    Math.sin(Math.PI * t / 0.7)
);

cue('notify', 0.18, arpeggio([880, 990], 0.09));

console.log('\nNative artwork and audio generated successfully.');
