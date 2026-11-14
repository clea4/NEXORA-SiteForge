/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * End-to-End Verification Suite for NEXORA SiteForge™ AI Website & Web Application Builder
 */

import JSZip from 'jszip';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const BENCHMARK_PROMPT =
  'Create a luxury flower shop website with a homepage, product gallery, shopping cart interface, contact page, and elegant lavender-and-gold styling.';

interface AssertionResult {
  id: number;
  name: string;
  passed: boolean;
  details: string;
}

const results: AssertionResult[] = [];
let nextId = 1;

function assert(condition: boolean, name: string, details: string) {
  results.push({
    id: nextId++,
    name,
    passed: Boolean(condition),
    details
  });
}

async function runTests() {
  console.log('================================================================');
  console.log('NEXORA SiteForge™ — AI Website & Web App Builder E2E Verification');
  console.log(`Target Server: ${BASE_URL}`);
  console.log(`Prompt: "${BENCHMARK_PROMPT}"`);
  console.log('================================================================\n');

  // 1. Authenticate as owner account
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'macleatak@gmail.com',
      password: 'Nexora@2026'
    })
  });
  const loginData = await loginRes.json();
  const token = loginData.sessionToken;

  assert(
    loginRes.status === 200 && Boolean(token),
    '1. Authenticate user session for AI Generation Engine',
    `HTTP ${loginRes.status}, sessionToken issued=${Boolean(token)}`
  );

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'x-session-token': token
  };

  // 2. Generate Luxury Flower Shop Website via POST /api/code-projects/generate
  const genRes = await fetch(`${BASE_URL}/api/code-projects/generate`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      prompt: BENCHMARK_PROMPT,
      projectType: 'website'
    })
  });
  const genData = await genRes.json();
  const project = genData.project;
  const compileResult = genData.compileResult;

  assert(
    genRes.status === 201 && Boolean(project?.id),
    '2. Generate project from luxury flower shop prompt',
    `HTTP ${genRes.status}, projectId=${project?.id}, name="${project?.name}", engineUsed=${genData.engineUsed}, geminiConfigured=${genData.geminiConfigured}`
  );

  // 3. Verify structured React + TypeScript + Tailwind CSS source files
  const files: any[] = project?.files || [];
  const filePaths = files.map(f => f.path);
  const requiredFiles = [
    'package.json',
    'vite.config.ts',
    'tsconfig.json',
    'index.html',
    'src/main.tsx',
    'src/index.css',
    'src/types.ts',
    'src/data/catalog.ts',
    'src/components/Navbar.tsx',
    'src/components/Footer.tsx',
    'src/pages/HomePage.tsx',
    'src/pages/ProductGalleryPage.tsx',
    'src/pages/CartPage.tsx',
    'src/pages/ContactPage.tsx',
    'src/App.tsx'
  ];
  const missingFiles = requiredFiles.filter(req => !filePaths.includes(req));

  assert(
    missingFiles.length === 0 && files.length >= 15,
    '3. Verify all required multi-file React + TypeScript + Tailwind source files exist',
    `Total files=${files.length}, missing=${missingFiles.length === 0 ? 'none' : missingFiles.join(', ')}`
  );

  // 4. Verify Homepage, Product Gallery, Shopping Cart, Contact Page, and Lavender-and-Gold styling in generated source code
  const appCode = files.find(f => f.path === 'src/App.tsx')?.content || '';
  const homeCode = files.find(f => f.path === 'src/pages/HomePage.tsx')?.content || '';
  const galleryCode = files.find(f => f.path === 'src/pages/ProductGalleryPage.tsx')?.content || '';
  const cartCode = files.find(f => f.path === 'src/pages/CartPage.tsx')?.content || '';
  const contactCode = files.find(f => f.path === 'src/pages/ContactPage.tsx')?.content || '';
  const catalogCode = files.find(f => f.path === 'src/data/catalog.ts')?.content || '';
  const combinedSourceLower = (
    appCode +
    homeCode +
    galleryCode +
    cartCode +
    contactCode +
    catalogCode
  ).toLowerCase();

  const hasAllViewsAndStyling =
    homeCode.length > 500 &&
    galleryCode.length > 500 &&
    cartCode.length > 500 &&
    contactCode.length > 500 &&
    combinedSourceLower.includes('lavender') &&
    (combinedSourceLower.includes('gold') || combinedSourceLower.includes('#d4af37') || combinedSourceLower.includes('amber')) &&
    combinedSourceLower.includes('cart') &&
    combinedSourceLower.includes('contact');

  assert(
    hasAllViewsAndStyling,
    '4. Verify generated code implements Homepage, Product Gallery, Shopping Cart, Contact Page, and Lavender-and-Gold styling',
    `HomePage=${homeCode.length}B, ProductGalleryPage=${galleryCode.length}B, CartPage=${cartCode.length}B, ContactPage=${contactCode.length}B`
  );

  // 5. Verify isolated sandbox compilation (Step 2)
  assert(
    compileResult?.success === true &&
      Array.isArray(compileResult?.errors) &&
      compileResult.errors.length === 0 &&
      typeof compileResult?.srcDoc === 'string' &&
      compileResult.srcDoc.includes('<!DOCTYPE html>') &&
      compileResult.srcDoc.includes('SITEFORGE_SANDBOX_RUNTIME_ERROR'),
    '5. Verify isolated sandbox bundle compiles cleanly with zero TypeScript/JSX errors',
    `compileResult.success=${compileResult?.success}, errors=${compileResult?.errors?.length}, srcDoc size=${compileResult?.srcDoc?.length || 0} bytes`
  );

  // 6. Verify compilation error detection when broken syntax is submitted
  const brokenCompileRes = await fetch(`${BASE_URL}/api/code-projects/compile`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      projectName: 'Broken Syntax Test',
      files: [
        {
          path: 'src/App.tsx',
          name: 'App.tsx',
          language: 'tsx',
          content: 'import React from "react"; export default function App() { return <div>Unclosed tag; }',
          updatedAt: new Date().toISOString()
        }
      ]
    })
  });
  const brokenCompileData = await brokenCompileRes.json();

  assert(
    brokenCompileData?.compileResult?.success === false &&
      brokenCompileData?.compileResult?.errors?.length > 0,
    '6. Verify sandbox compiler catches and reports syntax/compilation errors with file & line diagnostics',
    `success=${brokenCompileData?.compileResult?.success}, reportedError="${brokenCompileData?.compileResult?.errors?.[0]?.message}"`
  );

  // 7. Test Follow-Up Conversational AI Editing (Step 3)
  const followUpPrompt =
    'Add a VIP Bridal Floral Couture package to the gallery and homepage with royal lavender and 24K gold styling';
  const editRes = await fetch(`${BASE_URL}/api/projects/${project.id}/code/edit`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      instruction: followUpPrompt
    })
  });
  const editData = await editRes.json();
  const updatedProject = editData.project;
  const updatedFiles: any[] = updatedProject?.files || [];

  const preservedFilesCheck = requiredFiles.every(req =>
    updatedFiles.some(f => f.path === req)
  );
  const allUpdatedContentLower = updatedFiles.map(f => f.content || '').join('\n').toLowerCase();

  assert(
    editRes.status === 200 &&
      preservedFilesCheck &&
      editData.compileResult?.success === true &&
      (updatedProject?.codeVersions?.length || 0) >= 2 &&
      (editData.newVersion?.changedFiles?.length || 0) >= 1 &&
      (allUpdatedContentLower.includes('bridal') || allUpdatedContentLower.includes('couture') || allUpdatedContentLower.includes('vip')),
    '7. Verify conversational AI editing updates target files, preserves existing files, recompiles preview, and records Version v2',
    `HTTP ${editRes.status}, preservedAll15Files=${preservedFilesCheck}, versionsCount=${updatedProject?.codeVersions?.length}, changedFiles=[${editData.newVersion?.changedFiles?.join(', ')}]`
  );

  // 8. Test Undo / Version History Rollback (Step 3.5)
  const v1Id = updatedProject.codeVersions[0].id;
  const restoreRes = await fetch(`${BASE_URL}/api/projects/${project.id}/code/restore-version`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ versionId: v1Id })
  });
  const restoreData = await restoreRes.json();

  assert(
    restoreRes.status === 200 &&
      restoreData.compileResult?.success === true &&
      restoreData.restoredVersion?.id === v1Id,
    '8. Verify project version history rollback restores prior snapshot and recompiles cleanly',
    `HTTP ${restoreRes.status}, restoredTo="${restoreData.restoredVersion?.label}", totalSnapshots=${restoreData.project?.codeVersions?.length}`
  );

  // 9. Test Binary .ZIP Project Export & Source Ownership (Step 4)
  const zipRes = await fetch(`${BASE_URL}/api/projects/${project.id}/code/export-zip`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'x-session-token': token
    }
  });
  const zipArrayBuffer = await zipRes.arrayBuffer();
  const loadedZip = await JSZip.loadAsync(zipArrayBuffer);
  const zipEntries = Object.keys(loadedZip.files);
  const hasPkgJsonInZip = Boolean(loadedZip.files['package.json']);
  const hasAppTsxInZip = Boolean(loadedZip.files['src/App.tsx']);
  const hasGalleryInZip = Boolean(loadedZip.files['src/pages/ProductGalleryPage.tsx']);
  const hasCartInZip = Boolean(loadedZip.files['src/pages/CartPage.tsx']);
  const hasContactInZip = Boolean(loadedZip.files['src/pages/ContactPage.tsx']);
  const hasDeployManifestInZip = Boolean(loadedZip.files['siteforge-deploy.json']);

  assert(
    zipRes.status === 200 &&
      hasPkgJsonInZip &&
      hasAppTsxInZip &&
      hasGalleryInZip &&
      hasCartInZip &&
      hasContactInZip &&
      hasDeployManifestInZip,
    '9. Verify exported .ZIP archive is valid and contains all runnable React + TypeScript + Tailwind source files',
    `HTTP ${zipRes.status}, zipSize=${zipArrayBuffer.byteLength} bytes, entriesCount=${zipEntries.length}`
  );

  // 10. Clean up test project so database stays tidy (or keep one sample if desired; let's delete temporary test project)
  await fetch(`${BASE_URL}/api/projects/${project.id}`, {
    method: 'DELETE',
    headers: authHeaders
  });

  // Print Summary Table
  console.log('\n--- TEST RESULTS ---');
  let passedCount = 0;
  for (const r of results) {
    if (r.passed) passedCount++;
    console.log(`[${r.passed ? 'PASS' : 'FAIL'}] #${r.id} ${r.name}`);
    console.log(`       -> ${r.details}`);
  }
  console.log(`\nSummary: ${passedCount}/${results.length} assertions passed.`);
  if (passedCount !== results.length) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
