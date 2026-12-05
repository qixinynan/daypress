const {copyFileSync}=require('node:fs');
const {resolve}=require('node:path');
copyFileSync(resolve(__dirname,'../../shared/edition.cjs'),resolve(__dirname,'../src/edition.js'));
