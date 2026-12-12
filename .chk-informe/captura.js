/* Comprobación temporal (no se commitea): captura de informe.html con Chrome sin interfaz. */
const { execFileSync } = require('child_process'), path = require('path');
const d = __dirname, alto = process.argv[2] || '2100';
execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars',
  '--window-size=1100,' + alto, '--screenshot=' + path.join(d, 'informe.png'), path.join(d, 'informe.html')], { stdio: 'inherit', timeout: 60000 });
console.log('ok');
