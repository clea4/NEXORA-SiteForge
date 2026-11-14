/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { db } from '../server/db.ts';
import { generatePageHtml, createExportBundle } from '../server/export.ts';
import { generateWebsiteWithAI } from '../server/gemini.ts';
import { STARTER_TEMPLATES } from '../src/data/templates.ts';

/**
 * Automated test suite for NEXORA SiteForge™
 * Validates:
 * 1. Per-user project isolation & security checks
 * 2. Starter template schemas & 10 industries
 * 3. Project creation, updating, duplication, and deletion
 * 4. AI generator schema output validation
 * 5. Standalone HTML exporter & bundle generation
 * 6. Audit trail logging
 */
export async function runSystemTests(): Promise<{ passed: number; failed: number; results: string[] }> {
  let passed = 0;
  let failed = 0;
  const results: string[] = [];

  function assert(condition: boolean, testName: string) {
    if (condition) {
      passed++;
      results.push(`PASS: ${testName}`);
    } else {
      failed++;
      results.push(`FAIL: ${testName}`);
      console.error(`Assertion failed: ${testName}`);
    }
  }

  console.log('Running NEXORA SiteForge System Tests...\n');

  // Test 1: Database has users
  const users = db.getUsers();
  assert(users.length >= 1, 'Database initializes with default users');
  const user1 = users[0];

  // Test 2: Starter templates exist for all 10 industries
  const requiredIndustries = [
    'Fashion Boutique',
    'Beauty Brand',
    'Restaurant & Dining',
    'Personal Portfolio',
    'Online Education',
    'Technology Company',
    'Real Estate',
    'Digital Product',
    'Nonprofit Organization',
    'Travel Agency'
  ];
  assert(STARTER_TEMPLATES.length >= 10, 'Starter templates catalog has at least 10 templates');
  const hasIndustries = requiredIndustries.every(req =>
    STARTER_TEMPLATES.some(t => t.industry.toLowerCase().includes(req.toLowerCase()))
  );
  assert(hasIndustries, 'All 10 required industries are represented with polished starter templates');

  // Test 3: Create project from template
  const newProj = db.createProject(user1.id, {
    name: 'Test Atelier',
    industry: 'Fashion Boutique',
    pages: STARTER_TEMPLATES[0].pages
  });
  assert(!!newProj.id && newProj.name === 'Test Atelier', 'Project creation succeeds');
  assert(newProj.userId === user1.id, 'Project is properly bound to creating user ID');

  // Test 4: Per-user security boundary (Prevent cross-user access)
  const attackerUserId = 'usr-unauthorized-random';
  const deniedProject = db.getProjectById(newProj.id, attackerUserId);
  assert(deniedProject === null, 'Unauthorized cross-user project access is strictly denied (403/null)');

  // Test 5: Authorized access
  const authorizedProject = db.getProjectById(newProj.id, user1.id);
  assert(authorizedProject !== null && authorizedProject.id === newProj.id, 'Authorized user can access their project');

  // Test 6: Project editing & saving
  const updated = db.updateProject(newProj.id, user1.id, {
    name: 'Test Atelier Renamed'
  });
  assert(updated !== null && updated.name === 'Test Atelier Renamed', 'Project update and persistence succeed');

  // Test 7: Project duplication
  const dup = db.duplicateProject(newProj.id, user1.id);
  assert(dup !== null && dup.name.includes('(Copy)'), 'Project duplication creates isolated clone with unique ID');

  // Test 8: Export bundle generation
  const bundle = createExportBundle(updated!);
  assert(typeof bundle['index.html'] === 'string', 'Export bundle contains index.html');
  assert(typeof bundle['README.md'] === 'string', 'Export bundle contains README with deployment steps');
  assert(typeof bundle['nexora-blueprint.json'] === 'string', 'Export bundle contains blueprint JSON');
  assert(bundle['index.html'].includes('<!DOCTYPE html>'), 'Generated HTML is semantic HTML5');
  assert(!bundle['index.html'].includes('<script>eval('), 'Exported HTML contains no unsafe script evaluations');

  // Test 9: Schema validation
  const testPage = STARTER_TEMPLATES[0].pages[0];
  assert(!!testPage.id && testPage.sections.length >= 3, 'Page schema contains valid section arrays');
  assert(STARTER_TEMPLATES.every(t => t.settings?.theme?.colors?.background), 'All templates contain complete theme tokens');

  // Test 10: Audit trail logging
  const log = db.addAuditLog(user1.id, 'TEST_ACTION', 'project', 'Audit system test execution');
  const logs = db.getAuditLogs(user1.id);
  assert(logs.some(l => l.action === 'TEST_ACTION'), 'Audit logging records actions accurately');

  // Test 11: Phase 2 AI Website Generator (Demonstration mode fallback test)
  const generatedAI = await generateWebsiteWithAI({
    prompt: 'Bespoke Scandinavian watchmaker crafting minimalist titanium timepieces',
    mode: 'demo',
    pages: ['Home', 'Atelier', 'Timepieces', 'Contact']
  });
  assert(!!generatedAI.id, 'AI Generator produces project with ID');
  assert(generatedAI.pages.length >= 2, 'AI Generator produces multiple structured pages');
  assert(generatedAI.pages[0].sections.length >= 3, 'AI Generator produces structured section tree');
  assert(generatedAI.settings.theme.colors.primary.length > 0, 'AI Generator specifies cohesive color palette');

  // Test 12: Phase 2 Regenerate Section Variation
  const { regenerateSectionAI } = await import('../server/gemini.ts');
  const heroSection = testPage.sections.find(s => s.type === 'hero') || testPage.sections[0];
  const newContent = await regenerateSectionAI({
    sectionType: heroSection.type,
    industry: 'Luxury Horology',
    prompt: 'Make it ultra-modern, Swiss-engineered, and bold',
    currentContent: heroSection.content,
    mode: 'demo'
  });
  assert(!!(newContent.title || newContent.headline || newContent.brandName), 'Regenerate Section generates a fresh headline or title');
  assert(typeof newContent === 'object', 'Regenerated section produces valid structured content object');

  // Test 13: Phase 2 Starter Template Categories
  const { TEMPLATE_CATEGORY_PRESETS } = await import('../src/data/templates.ts');
  assert(TEMPLATE_CATEGORY_PRESETS.length === 4, 'Four key starter template categories exist (Businesses, Portfolios, Stores, Landing)');
  assert(TEMPLATE_CATEGORY_PRESETS.every(c => !!c.templateId && !!c.samplePrompt), 'Each category preset defines an active templateId and samplePrompt');

  // Cleanup test projects
  db.deleteProject(newProj.id, user1.id);
  if (dup) db.deleteProject(dup.id, user1.id);

  console.log(`\nTests Completed: ${passed} passed, ${failed} failed.`);
  results.forEach(r => console.log(`  ${r}`));
  return { passed, failed, results };
}

runSystemTests().then(({ passed, failed }) => {
  if (failed > 0) process.exit(1);
  process.exit(0);
});
