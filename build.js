// Build standalone single-file index.html from src/*
const fs = require('fs'), path = require('path');
const D = path.join(__dirname, 'src');
const rd = (f) => fs.readFileSync(path.join(D, f), 'utf8');
const three = rd('00_three.r160.js');
if (!three.startsWith('0,\n')) throw new Error('three must start with 0,');
const names = fs.readdirSync(D).filter((f) => f.endsWith('.js') && f !== '00_three.r160.js').sort();
const js = names.map(rd).join('\n');
const html = rd('head.html') + '<script>\n' + three + '\n<\/script>\n<script>' + js;
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html', fs.statSync(path.join(__dirname, 'index.html')).size, 'bytes; modules:', names.join(', '));
