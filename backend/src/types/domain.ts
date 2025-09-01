export interface DomainSale {
  id: string;
  domain_name: string;
  sale_price: number;
  currency: string;
  sale_date: Date;
  tx_hash: string;
  block_number: number;
  seller_address: string;
  buyer_address: string;
  registrar_iana_id: number;
  ownership_token_chain_id: string;
  created_at: Date;
  updated_at: Date;
}

export interface DomainFeatures {
  id: string;
  domain_name: string;
  length: number;
  character_count: number;
  digit_count: number;
  hyphen_count: number;
  vowel_count: number;
  consonant_count: number;
  tld: string;
  tld_category: string;
  is_palindrome: boolean;
  has_repeating_chars: boolean;
  has_sequence: boolean;
  keyword_relevance_score: number;
  phonetic_quality_score: number;
  pattern_score: number;
  premium_score: number;
  overall_rarity_score: number;
  created_at: Date;
  updated_at: Date;
}

export interface TokenPurchasedEvent {
  id: string;
  name: string;
  type: string;
  uniqueId: string;
  relayId: string | null;
  eventData: {
    type: string;
    txHash: string;
    logIndex: number;
    finalized: boolean;
    networkId: string;
    blockNumber: string;
    registrarIanaId: number;
    domaRecordAddress: string;
    ownershipTokenChainId: string;
    ownershipTokenOwnerAddress: string;
    name: string;
    price?: number;
    currency?: string;
  };
}

export interface GraphQLResponse<T> {
  data: T;
  errors?: Array<{
    message: string;
    locations?: Array<{
      line: number;
      column: number;
    }>;
    path?: string[];
  }>;
}

export interface PaginatedResponse<T> {
  items: T[];
  totalCount: number;
  hasMore: boolean;
  nextCursor?: string;
}