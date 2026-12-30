export type SearchResult = {
  id: number;
  name: string;
  organization_id?: number;
};

export type SearchResults = {
  organizations: SearchResult[];
  contacts: SearchResult[];
  deals: SearchResult[];
};
