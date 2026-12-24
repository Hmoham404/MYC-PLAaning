import assert from 'node:assert/strict';
const origin=process.env.MYC_DEV_URL||'http://127.0.0.1:5173';
const response=await fetch(origin+'/src/persistence.ts');
assert.equal(response.status,200);
const source=await response.text();
// Verify the actual browser-served module, not Vitest's different env shim.
assert.match(source,/import\.meta\.env\s*=/,'Vite must inject environment configuration in the served browser module');
const environment=source.match(/import\.meta\.env\s*=\s*(\{[^\n]*\});/);
assert.ok(environment,'Browser environment must be initialized before configuration is read');
const env=JSON.parse(environment[1]);
assert.equal(typeof env.BASE_URL,'string');
const startup=await (await fetch(origin+'/src/main.tsx')).text();
assert.ok(startup.includes('AppBoundary')&&startup.includes('LoadingFailure'));
// Follow the browser-served import: Windows/Vite may retain an obsolete .ts
// resolution after a similarly named helper is renamed to another module.
const weekly=await (await fetch(origin+'/src/WeeklyCapacityPanel.tsx')).text();
const departmentImport=weekly.match(/import DepartmentParameters from ["']([^"']+)["']/);
assert.ok(departmentImport,'Weekly planning must load the department component');
assert.equal(new URL(departmentImport[1],origin).pathname,'/src/DepartmentParameters.tsx','Load the React component, never the former .ts helper');
const departmentResponse=await fetch(new URL(departmentImport[1],origin));
assert.equal(departmentResponse.status,200);
const component=await departmentResponse.text();
assert.match(component,/export\s+(?:default\b|\{[^}]*\bas default\b)/,'The imported module must export its React component');
console.log('Démarrage navigateur : configuration Vite injectée et composant de paramètres chargé depuis le bon fichier.');
