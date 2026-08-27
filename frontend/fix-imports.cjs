const fs = require('fs');
const path = require('path');

function processDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDir(fullPath);
    } else if (fullPath.endsWith('.js') || fullPath.endsWith('.jsx')) {
      let content = fs.readFileSync(fullPath, 'utf8');
      let changed = false;
      content = content.replace(/from\s+['\"](\.[^'\"]+)['\"]/g, (match, p1) => {
        if (p1.endsWith('.jsx') || p1.endsWith('.js') || p1.endsWith('.css') || p1.endsWith('.svg') || p1.endsWith('.png') || p1.endsWith('.jpg')) return match;
        
        const targetPathJsx = path.resolve(path.dirname(fullPath), p1 + '.jsx');
        const targetPathJs = path.resolve(path.dirname(fullPath), p1 + '.js');
        const targetPathIndexJsx = path.resolve(path.dirname(fullPath), p1, 'index.jsx');
        const targetPathIndexJs = path.resolve(path.dirname(fullPath), p1, 'index.js');
        
        if (fs.existsSync(targetPathJsx)) {
          changed = true;
          return `from '${p1}.jsx'`;
        } else if (fs.existsSync(targetPathJs)) {
          changed = true;
          return `from '${p1}.js'`;
        } else if (fs.existsSync(targetPathIndexJsx)) {
            changed = true;
            return `from '${p1}/index.jsx'`;
        } else if (fs.existsSync(targetPathIndexJs)) {
            changed = true;
            return `from '${p1}/index.js'`;
        }
        return match;
      });
      if (changed) {
        console.log('Fixed imports in', fullPath);
        fs.writeFileSync(fullPath, content);
      }
    }
  }
}

processDir('src');
