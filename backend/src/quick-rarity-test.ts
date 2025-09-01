#!/usr/bin/env ts-node

import { RarityScoringService } from './services/ml-rarity-scoring';
import { DomainFeatures } from './types/domain';

/**
 * Quick test of the rarity scoring algorithm
 */

async function testRarityScoring() {
  console.log('🎯 Testing Rarity Scoring Algorithm');
  console.log('='.repeat(50));

  const rarityScorer = new RarityScoringService();

  // Test domains with known characteristics
  const testDomains: DomainFeatures[] = [
    {
      id: 'test-1',
      domain_name: 'x.com',
      length: 1,
      character_count: 1,
      digit_count: 0,
      hyphen_count: 0,
      vowel_count: 0,
      consonant_count: 1,
      tld: 'com',
      tld_category: 'commercial',
      is_palindrome: true,
      has_repeating_chars: false,
      has_sequence: false,
      keyword_relevance_score: 0,
      phonetic_quality_score: 50,
      pattern_score: 60,
      premium_score: 40,
      overall_rarity_score: 0,
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 'test-2',
      domain_name: 'abc.xyz',
      length: 3,
      character_count: 3,
      digit_count: 0,
      hyphen_count: 0,
      vowel_count: 1,
      consonant_count: 2,
      tld: 'xyz',
      tld_category: 'generic',
      is_palindrome: false,
      has_repeating_chars: false,
      has_sequence: true,
      keyword_relevance_score: 0,
      phonetic_quality_score: 52,
      pattern_score: 55,
      premium_score: 33,
      overall_rarity_score: 0,
      created_at: new Date(),
      updated_at: new Date()
    },
    {
      id: 'test-3',
      domain_name: 'test.com',
      length: 4,
      character_count: 4,
      digit_count: 0,
      hyphen_count: 0,
      vowel_count: 1,
      consonant_count: 3,
      tld: 'com',
      tld_category: 'commercial',
      is_palindrome: false,
      has_repeating_chars: false,
      has_sequence: false,
      keyword_relevance_score: 0,
      phonetic_quality_score: 54,
      pattern_score: 30,
      premium_score: 40,
      overall_rarity_score: 0,
      created_at: new Date(),
      updated_at: new Date()
    }
  ];

  console.log('\n📊 Rarity Score Analysis:');
  for (const domain of testDomains) {
    const rarityReport = rarityScorer.generateRarityReport(domain);

    console.log(`\n📋 Domain: ${domain.domain_name}`);
    console.log(`  🎯 Total Rarity Score: ${rarityReport.breakdown.totalScore}/100`);
    console.log(`  📏 Length Score: ${rarityReport.breakdown.lengthScore}`);
    console.log(`  🏷️ TLD Premium: ${rarityReport.breakdown.tldPremiumScore}`);
    console.log(`  🔤 Character Pattern: ${rarityReport.breakdown.characterPatternScore}`);
    console.log(`  🎪 Special Features:`);
    if (rarityReport.breakdown.palindromeScore > 0) {
      console.log(`    - Palindrome: +${rarityReport.breakdown.palindromeScore}`);
    }
    if (rarityReport.breakdown.sequenceScore > 0) {
      console.log(`    - Sequence: +${rarityReport.breakdown.sequenceScore}`);
    }
    console.log(`  📈 Category: ${rarityReport.category.category} (${rarityReport.category.percentile}th percentile)`);
    console.log(`  🎯 Confidence: ${rarityReport.breakdown.confidence}%`);
  }

  // Test comparison functionality
  console.log('\n🆚 Domain Comparison Test:');
  const comparison = rarityScorer.compareDomains(testDomains[0], testDomains[2]);
  console.log(`${testDomains[0].domain_name} vs ${testDomains[2].domain_name}:`);
  console.log(`Winner: ${comparison.winner}`);
  console.log(`Comparison: ${comparison.comparison}`);

  // Validation tests
  console.log('\n✅ Validation Tests:');

  const allScoresValid = testDomains.every(domain => {
    const score = rarityScorer.calculateRarityScore(domain);
    return score.totalScore >= 0 && score.totalScore <= 100 &&
           score.confidence >= 0 && score.confidence <= 100;
  });

  console.log(`All scores within 0-100 range: ${allScoresValid ? '✅ PASS' : '❌ FAIL'}`);

  const shortDomainScoresHigher = rarityScorer.calculateRarityScore(testDomains[0]).totalScore >
                                  rarityScorer.calculateRarityScore(testDomains[2]).totalScore;

  console.log(`Short domains score higher than long ones: ${shortDomainScoresHigher ? '✅ PASS' : '❌ FAIL'}`);

  const comDomainScoresHigher = rarityScorer.calculateRarityScore(testDomains[0]).totalScore >
                                rarityScorer.calculateRarityScore(testDomains[1]).totalScore;

  console.log(`Premium TLD (.com) scores higher than generic (.xyz): ${comDomainScoresHigher ? '✅ PASS' : '❌ FAIL'}`);

  console.log('\n🎉 Rarity Scoring Test Complete!');

  return {
    success: allScoresValid && shortDomainScoresHigher,
    testResults: testDomains.map(d => ({
      domain: d.domain_name,
      score: rarityScorer.calculateRarityScore(d).totalScore
    }))
  };
}

// Run test if executed directly
if (require.main === module) {
  testRarityScoring()
    .then((results) => {
      console.log('\n📈 Test Results:', JSON.stringify(results, null, 2));
      process.exit(results.success ? 0 : 1);
    })
    .catch((error) => {
      console.error('❌ Test failed:', error);
      process.exit(1);
    });
}

export { testRarityScoring };