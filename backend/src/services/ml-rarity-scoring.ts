import { DomainFeatures } from '../types/domain';

export interface RarityBreakdown {
  lengthScore: number;
  characterPatternScore: number;
  palindromeScore: number;
  sequenceScore: number;
  repeatingCharsScore: number;
  tldPremiumScore: number;
  phoneticScore: number;
  keywordRelevanceScore: number;
  totalScore: number;
  confidence: number;
}

export interface RarityCategories {
  category: 'Ultra Rare' | 'Very Rare' | 'Rare' | 'Uncommon' | 'Common';
  percentile: number;
  description: string;
}

export interface TLDTierInfo {
  tier: 'Premium' | 'High' | 'Medium' | 'Standard';
  multiplier: number;
  description: string;
}

export class RarityScoringService {
  private readonly TLD_TIERS: { [tld: string]: TLDTierInfo } = {
    // Premium TLDs (Tier 1)
    'com': { tier: 'Premium', multiplier: 1.5, description: 'Commercial premium' },
    'net': { tier: 'Premium', multiplier: 1.4, description: 'Network premium' },
    'org': { tier: 'Premium', multiplier: 1.3, description: 'Organization premium' },
    'io': { tier: 'Premium', multiplier: 1.4, description: 'Tech premium' },
    'ai': { tier: 'Premium', multiplier: 1.6, description: 'AI premium' },

    // High Value TLDs (Tier 2)
    'xyz': { tier: 'High', multiplier: 1.2, description: 'Modern generic' },
    'app': { tier: 'High', multiplier: 1.3, description: 'Application focused' },
    'dev': { tier: 'High', multiplier: 1.3, description: 'Developer focused' },
    'tech': { tier: 'High', multiplier: 1.2, description: 'Technology focused' },
    'crypto': { tier: 'High', multiplier: 1.4, description: 'Cryptocurrency focused' },

    // Medium Value TLDs (Tier 3)
    'info': { tier: 'Medium', multiplier: 1.1, description: 'Information generic' },
    'biz': { tier: 'Medium', multiplier: 1.1, description: 'Business generic' },
    'me': { tier: 'Medium', multiplier: 1.1, description: 'Personal branding' },
    'co': { tier: 'Medium', multiplier: 1.2, description: 'Company focused' },

    // Standard TLDs (Tier 4)
    'online': { tier: 'Standard', multiplier: 1.0, description: 'Standard generic' },
    'site': { tier: 'Standard', multiplier: 1.0, description: 'Standard generic' },
    'website': { tier: 'Standard', multiplier: 1.0, description: 'Standard generic' }
  };

  private readonly LENGTH_SCORING = {
    1: 95,    // Single character - ultra rare
    2: 85,    // Two characters - very rare
    3: 75,    // Three characters - rare
    4: 60,    // Four characters - uncommon
    5: 45,    // Five characters - moderately valuable
    6: 35,    // Six characters - common
    7: 25,    // Seven characters - less valuable
    8: 20,    // Eight characters - common
    9: 15,    // Nine characters - common
    10: 10    // Ten+ characters - least valuable
  };

  private readonly KEYWORD_CATEGORIES = {
    // High-value business keywords
    business: ['app', 'pay', 'bank', 'shop', 'buy', 'sell', 'trade', 'invest', 'finance', 'money'],
    technology: ['ai', 'ml', 'tech', 'code', 'dev', 'api', 'cloud', 'data', 'web', 'crypto'],
    brandable: ['pro', 'max', 'plus', 'elite', 'prime', 'ultra', 'mega', 'super', 'best', 'top'],
    generic: ['home', 'news', 'blog', 'help', 'info', 'demo', 'test', 'free', 'new', 'old']
  };

  /**
   * Calculate comprehensive rarity score (0-100 scale)
   */
  calculateRarityScore(domain: DomainFeatures): RarityBreakdown {
    // Extract domain name without TLD for analysis
    const domainName = domain.domain_name.toLowerCase();
    const nameOnly = domainName.split('.')[0];

    // Calculate individual component scores
    const lengthScore = this.calculateLengthScore(nameOnly.length);
    const characterPatternScore = this.calculateCharacterPatternScore(nameOnly);
    const palindromeScore = this.calculatePalindromeScore(nameOnly, domain.is_palindrome);
    const sequenceScore = this.calculateSequenceScore(nameOnly, domain.has_sequence);
    const repeatingCharsScore = this.calculateRepeatingCharsScore(nameOnly, domain.has_repeating_chars);
    const tldPremiumScore = this.calculateTLDPremiumScore(domain.tld);
    const phoneticScore = this.calculatePhoneticScore(nameOnly);
    const keywordRelevanceScore = this.calculateKeywordRelevanceScore(nameOnly);

    // Weighted combination of scores
    const weights = {
      length: 0.25,          // 25% - Length is crucial
      characterPattern: 0.15, // 15% - Pattern recognition
      palindrome: 0.10,      // 10% - Special patterns
      sequence: 0.10,        // 10% - Sequential patterns
      repeatingChars: 0.05,  // 5% - Repetitive patterns
      tldPremium: 0.20,      // 20% - TLD value
      phonetic: 0.10,        // 10% - Pronunciation quality
      keywordRelevance: 0.05  // 5% - Keyword bonus
    };

    const totalScore = Math.round(
      lengthScore * weights.length +
      characterPatternScore * weights.characterPattern +
      palindromeScore * weights.palindrome +
      sequenceScore * weights.sequence +
      repeatingCharsScore * weights.repeatingChars +
      tldPremiumScore * weights.tldPremium +
      phoneticScore * weights.phonetic +
      keywordRelevanceScore * weights.keywordRelevance
    );

    // Calculate confidence based on consistency of scores
    const scores = [lengthScore, characterPatternScore, palindromeScore, sequenceScore, repeatingCharsScore, tldPremiumScore, phoneticScore, keywordRelevanceScore];
    const confidence = this.calculateConfidence(scores, totalScore);

    return {
      lengthScore,
      characterPatternScore,
      palindromeScore,
      sequenceScore,
      repeatingCharsScore,
      tldPremiumScore,
      phoneticScore,
      keywordRelevanceScore,
      totalScore: Math.max(0, Math.min(100, totalScore)),
      confidence
    };
  }

  /**
   * Calculate length-based rarity score
   */
  private calculateLengthScore(length: number): number {
    if (length <= 10) {
      return this.LENGTH_SCORING[length as keyof typeof this.LENGTH_SCORING] || 10;
    }

    // For very long domains, score decreases further
    return Math.max(1, 10 - (length - 10));
  }

  /**
   * Calculate character pattern score
   */
  private calculateCharacterPatternScore(name: string): number {
    let score = 40; // Base score

    // Check for numeric content
    const digitRatio = (name.match(/\d/g) || []).length / name.length;
    if (digitRatio > 0.5) {
      score -= 20; // Heavily numeric domains are less valuable
    } else if (digitRatio > 0) {
      score -= 10; // Some numbers reduce value
    }

    // Check for vowel-consonant balance
    const vowels = (name.match(/[aeiou]/g) || []).length;
    const consonants = name.length - vowels - (name.match(/\d/g) || []).length;
    const vowelRatio = vowels / name.length;

    // Optimal vowel ratio is around 0.3-0.5
    if (vowelRatio >= 0.3 && vowelRatio <= 0.5) {
      score += 10;
    } else if (vowelRatio < 0.2 || vowelRatio > 0.6) {
      score -= 10;
    }

    // Check for special character patterns
    if (name.includes('-') || name.includes('_')) {
      score -= 15; // Hyphens and underscores reduce brandability
    }

    // Check for double letters
    const hasDoubleLetters = /(.)\1/.test(name);
    if (hasDoubleLetters) {
      score += 5; // Double letters can be memorable
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Calculate palindrome bonus score
   */
  private calculatePalindromeScore(name: string, isPalindrome: boolean): number {
    if (!isPalindrome) return 0;

    // Palindromes are rare and memorable
    const baseBonus = 30;

    // Longer palindromes are rarer
    if (name.length >= 5) return baseBonus + 20;
    if (name.length >= 3) return baseBonus + 10;

    return baseBonus;
  }

  /**
   * Calculate sequence bonus score
   */
  private calculateSequenceScore(name: string, hasSequence: boolean): number {
    if (!hasSequence) return 0;

    // Sequential patterns are memorable
    const baseBonus = 20;

    // Check for common sequences
    const sequences = ['abc', 'xyz', '123', '789', 'qwe'];
    const hasCommonSequence = sequences.some(seq => name.includes(seq));

    if (hasCommonSequence) return baseBonus + 15;

    return baseBonus;
  }

  /**
   * Calculate repeating characters score
   */
  private calculateRepeatingCharsScore(name: string, hasRepeatingChars: boolean): number {
    if (!hasRepeatingChars) return 0;

    // Some repetition can be good for branding
    const repeats = name.match(/(.)\1+/g) || [];
    const totalRepeats = repeats.join('').length;

    // Moderate repetition is good, too much is bad
    if (totalRepeats / name.length < 0.3) {
      return 15; // Good amount of repetition
    } else if (totalRepeats / name.length < 0.5) {
      return 5; // Moderate repetition
    } else {
      return -10; // Too much repetition
    }
  }

  /**
   * Calculate TLD premium score
   */
  private calculateTLDPremiumScore(tld: string): number {
    const tldInfo = this.TLD_TIERS[tld.toLowerCase()];

    if (!tldInfo) {
      return 20; // Unknown TLD gets neutral score
    }

    // Convert multiplier to score (1.0 = 20, 1.6 = 60)
    return Math.round((tldInfo.multiplier - 0.5) * 40);
  }

  /**
   * Calculate phonetic quality score
   */
  private calculatePhoneticScore(name: string): number {
    let score = 50; // Base score

    // Easy to pronounce combinations
    const easyPatterns = ['app', 'web', 'max', 'pro', 'dev', 'net', 'com'];
    const hasEasyPattern = easyPatterns.some(pattern => name.includes(pattern));
    if (hasEasyPattern) score += 15;

    // Difficult consonant clusters
    const difficultClusters = ['ght', 'tch', 'sch', 'str', 'spr', 'scr'];
    const hasDifficultCluster = difficultClusters.some(cluster => name.includes(cluster));
    if (hasDifficultCluster) score -= 10;

    // Check for alternating vowel-consonant pattern (easier to pronounce)
    let alternatingPattern = true;
    for (let i = 0; i < name.length - 1; i++) {
      const current = /[aeiou]/.test(name[i]);
      const next = /[aeiou]/.test(name[i + 1]);
      if (current === next) {
        alternatingPattern = false;
        break;
      }
    }
    if (alternatingPattern && name.length > 2) score += 10;

    return Math.max(0, Math.min(100, score));
  }

  /**
   * Calculate keyword relevance score
   */
  private calculateKeywordRelevanceScore(name: string): number {
    let score = 0;

    // Check for high-value keywords
    for (const [category, keywords] of Object.entries(this.KEYWORD_CATEGORIES)) {
      for (const keyword of keywords) {
        if (name.includes(keyword)) {
          switch (category) {
            case 'business':
              score += 25;
              break;
            case 'technology':
              score += 20;
              break;
            case 'brandable':
              score += 15;
              break;
            case 'generic':
              score += 5;
              break;
          }
        }
      }
    }

    return Math.min(50, score); // Cap at 50 points
  }

  /**
   * Calculate confidence score based on score consistency
   */
  private calculateConfidence(scores: number[], totalScore: number): number {
    // Calculate standard deviation of scores
    const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const variance = scores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / scores.length;
    const stdDev = Math.sqrt(variance);

    // Higher consistency = higher confidence
    const consistency = Math.max(0, 100 - (stdDev / mean) * 100);

    // Factor in total score (extreme scores might be less reliable)
    let scoreReliability = 100;
    if (totalScore < 10 || totalScore > 90) {
      scoreReliability = 80;
    }

    return Math.round((consistency * 0.7 + scoreReliability * 0.3));
  }

  /**
   * Get rarity category from score
   */
  getRarityCategory(score: number): RarityCategories {
    if (score >= 80) {
      return {
        category: 'Ultra Rare',
        percentile: 99,
        description: 'Extremely rare domain with exceptional characteristics'
      };
    } else if (score >= 65) {
      return {
        category: 'Very Rare',
        percentile: 95,
        description: 'Highly valuable domain with strong rarity indicators'
      };
    } else if (score >= 50) {
      return {
        category: 'Rare',
        percentile: 80,
        description: 'Valuable domain with notable rarity features'
      };
    } else if (score >= 35) {
      return {
        category: 'Uncommon',
        percentile: 60,
        description: 'Above-average domain with some valuable characteristics'
      };
    } else {
      return {
        category: 'Common',
        percentile: 40,
        description: 'Standard domain with basic characteristics'
      };
    }
  }

  /**
   * Get TLD tier information
   */
  getTLDTierInfo(tld: string): TLDTierInfo {
    return this.TLD_TIERS[tld.toLowerCase()] || {
      tier: 'Standard',
      multiplier: 1.0,
      description: 'Standard generic TLD'
    };
  }

  /**
   * Generate detailed rarity report
   */
  generateRarityReport(domain: DomainFeatures): {
    breakdown: RarityBreakdown;
    category: RarityCategories;
    tldInfo: TLDTierInfo;
    recommendations: string[];
  } {
    const breakdown = this.calculateRarityScore(domain);
    const category = this.getRarityCategory(breakdown.totalScore);
    const tldInfo = this.getTLDTierInfo(domain.tld);

    const recommendations: string[] = [];

    // Generate recommendations based on scores
    if (breakdown.lengthScore < 30) {
      recommendations.push('Consider shorter domain names for higher value');
    }

    if (breakdown.tldPremiumScore < 30) {
      recommendations.push('Premium TLD (.com, .ai, .io) would increase value');
    }

    if (breakdown.phoneticScore < 40) {
      recommendations.push('Domain may be difficult to pronounce - consider phonetic alternatives');
    }

    if (breakdown.keywordRelevanceScore === 0) {
      recommendations.push('Adding relevant keywords could improve brandability');
    }

    if (breakdown.palindromeScore > 0 || breakdown.sequenceScore > 0) {
      recommendations.push('Domain has special patterns that enhance memorability');
    }

    if (breakdown.confidence < 70) {
      recommendations.push('Score confidence is moderate - consider additional analysis');
    }

    return {
      breakdown,
      category,
      tldInfo,
      recommendations
    };
  }

  /**
   * Compare two domains' rarity scores
   */
  compareDomains(domain1: DomainFeatures, domain2: DomainFeatures): {
    domain1: { breakdown: RarityBreakdown; category: RarityCategories };
    domain2: { breakdown: RarityBreakdown; category: RarityCategories };
    comparison: string;
    winner: 'domain1' | 'domain2' | 'tie';
  } {
    const breakdown1 = this.calculateRarityScore(domain1);
    const breakdown2 = this.calculateRarityScore(domain2);
    const category1 = this.getRarityCategory(breakdown1.totalScore);
    const category2 = this.getRarityCategory(breakdown2.totalScore);

    let winner: 'domain1' | 'domain2' | 'tie';
    let comparison: string;

    const scoreDiff = breakdown1.totalScore - breakdown2.totalScore;

    if (Math.abs(scoreDiff) < 3) {
      winner = 'tie';
      comparison = `Both domains have very similar rarity scores (${breakdown1.totalScore} vs ${breakdown2.totalScore})`;
    } else if (scoreDiff > 0) {
      winner = 'domain1';
      comparison = `${domain1.domain_name} is rarer by ${scoreDiff.toFixed(1)} points (${breakdown1.totalScore} vs ${breakdown2.totalScore})`;
    } else {
      winner = 'domain2';
      comparison = `${domain2.domain_name} is rarer by ${Math.abs(scoreDiff).toFixed(1)} points (${breakdown2.totalScore} vs ${breakdown1.totalScore})`;
    }

    return {
      domain1: { breakdown: breakdown1, category: category1 },
      domain2: { breakdown: breakdown2, category: category2 },
      comparison,
      winner
    };
  }
}