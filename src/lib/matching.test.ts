import { describe, expect, it } from 'vitest';
import { findPossibleMatches, resolveSynonym } from './matching';
import type { AvailableItem } from '../types/item';

function makeItem(overrides: Partial<AvailableItem> = {}): AvailableItem {
  return {
    id: 'item-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Navy backpack with water bottle pocket and silver zipper',
    image_url: null,
    location: 'Main Library Second Floor',
    report_date: '2026-12-10',
    item_type: 'lost',
    status: 'open',
    created_at: '2026-12-10T10:00:00Z',
    is_owner: false,
    ...overrides,
  };
}

describe('findPossibleMatches', () => {
  describe('text normalization', () => {
    it('treats uppercase and lowercase text identically', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'BLUE JANSPORT BACKPACK',
        category: 'BAGS & BACKPACKS',
        description: 'SILVER ZIPPER AND SIDE POCKET',
        location: 'MAIN LIBRARY SECOND FLOOR',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'blue jansport backpack',
        category: 'bags & backpacks',
        description: 'silver zipper and side pocket',
        location: 'main library second floor',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
      expect(matches[0].confidenceLabel).toBe('High Similarity');
    });

    it('strips punctuation and collapses extra whitespace', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: '  Blue,   JanSport—Backpack!!  ',
        description: 'Silver-zipper;   front/pocket...  scratched.',
        location: '  Science   Building,  Room #204  ',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Blue JanSport Backpack',
        description: 'Silver zipper front pocket scratched',
        location: 'Science Building Room 204',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });

    it('ignores stop words when comparing item details', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Backpack with a Bottle',
        description: 'It was near the desk in the corner of a room',
        location: 'Near the Entrance of the Library',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Backpack Bottle',
        description: 'Desk corner room',
        location: 'Entrance Library',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });

    it('normalizes regular plural forms (-s, -es, -ies) in item fields', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Wallets',
        category: 'Wallets & Student IDs',
        description: 'Contains keys and campus libraries cards and glasses',
        location: 'Main Libraries',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Wallet',
        category: 'Wallets & Student IDs',
        description: 'Contains key and campus library card and glass',
        location: 'Main Library',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });

    it('normalizes -es plurals in descriptions consistently with singular words ending in -e (headphones vs headphone)', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Travel Pouch',
        category: 'Other',
        description: 'Wireless headphones black case',
        location: 'Student Union',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Travel Pouch',
        category: 'Other',
        description: 'Wireless headphone black case',
        location: 'Student Union',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].reasons.some((r) => r.includes('headphone'))).toBe(
        true,
      );
      expect(matches[0].score).toBe(100);
    });

    it('normalizes cases/case, phones/phone, glasses/glass, and boxes/box consistently', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Reading Glasses',
        category: 'Other',
        description: 'Protective cases for phones and small boxes',
        location: 'Bookstore',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Reading Glass',
        category: 'Other',
        description: 'Protective case for phone and small box',
        location: 'Bookstore',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
      expect(matches[0].reasons.some((r) => r.includes('case'))).toBe(true);
      expect(matches[0].reasons.some((r) => r.includes('phone'))).toBe(true);
      expect(matches[0].reasons.some((r) => r.includes('box'))).toBe(true);
    });

    it('handles empty strings safely without NaN or errors', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: '',
        category: '',
        description: '',
        location: '',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: '',
        category: '',
        description: '',
        location: '',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toEqual([]);
    });
  });

  describe('synonym handling', () => {
    it('matches bagpack and rucksack with backpack', () => {
      const lostBagpack = makeItem({
        id: 'lost-bagpack',
        item_type: 'lost',
        item_name: 'Blue Bagpack',
      });
      const lostRucksack = makeItem({
        id: 'lost-rucksack',
        item_type: 'lost',
        item_name: 'Blue Rucksack',
      });
      const foundBackpack = makeItem({
        id: 'found-backpack',
        item_type: 'found',
        item_name: 'Blue Backpack',
      });

      const matches = findPossibleMatches([
        lostBagpack,
        lostRucksack,
        foundBackpack,
      ]);

      expect(matches).toHaveLength(2);
      expect(matches[0].score).toBe(100);
      expect(matches[1].score).toBe(100);
    });

    it('matches campus location abbreviations lib->library, bldg->building, and 2f->second floor', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        location: 'Main Lib Bldg 2F',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        location: 'Main Library Building Second Floor',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
      expect(
        matches[0].reasons.some((r) =>
          r.includes('Overlapping campus location'),
        ),
      ).toBe(true);
    });

    it('matches navy with blue across item names and descriptions', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Navy Backpack',
        description: 'Navy fabric with strap',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Blue Backpack',
        description: 'Blue fabric with strap',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });

    it('matches laptop with computer directly', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Silver Laptop',
        category: 'Electronics',
        description: '14 inch aluminum body',
        location: 'Engineering Lab',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Silver Computer',
        category: 'Electronics',
        description: '14 inch aluminum body',
        location: 'Engineering Laboratory',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });

    it('matches macbook with laptop through chained synonym normalization', () => {
      const lost = makeItem({
        id: 'lost-macbook',
        item_type: 'lost',
        item_name: 'MacBook Pro',
        category: 'Electronics',
        description: 'Space gray device in sleeve',
        location: 'Science Hall',
      });
      const found = makeItem({
        id: 'found-laptop',
        item_type: 'found',
        item_name: 'Laptop',
        category: 'Electronics',
        description: 'Dark gray charger pouch',
        location: 'Arts Center',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(
        matches[0].reasons.some((r) => r.includes('Similar item name')),
      ).toBe(true);
    });

    it('resolves macbook, laptop, and computer to the same canonical token', () => {
      const lostMacbook = makeItem({
        id: 'lost-macbook',
        item_type: 'lost',
        item_name: 'MacBook',
        category: 'Electronics',
        description: 'Silver chassis',
        location: 'Hall 1',
      });
      const foundComputer = makeItem({
        id: 'found-computer',
        item_type: 'found',
        item_name: 'Computer',
        category: 'Electronics',
        description: 'Silver chassis',
        location: 'Hall 1',
      });
      const foundLaptop = makeItem({
        id: 'found-laptop',
        item_type: 'found',
        item_name: 'Laptop',
        category: 'Electronics',
        description: 'Silver chassis',
        location: 'Hall 1',
      });

      const macVsComputer = findPossibleMatches([lostMacbook, foundComputer]);
      const macVsLaptop = findPossibleMatches([lostMacbook, foundLaptop]);

      expect(macVsComputer).toHaveLength(1);
      expect(macVsLaptop).toHaveLength(1);
      expect(macVsComputer[0].score).toBe(100);
      expect(macVsLaptop[0].score).toBe(100);
      expect(resolveSynonym('macbook')).toBe('computer');
      expect(resolveSynonym('laptop')).toBe('computer');
      expect(resolveSynonym('computer')).toBe('computer');
    });

    it('guards against synonym cycles and prototype property names without looping', () => {
      const cyclicSynonyms: Record<string, string> = {
        alpha: 'beta',
        beta: 'gamma',
        gamma: 'alpha',
      };

      expect(resolveSynonym('alpha', cyclicSynonyms)).toBe('gamma');
      expect(resolveSynonym('constructor', cyclicSynonyms)).toBe('constructor');
      expect(resolveSynonym('toString')).toBe('toString');
    });

    it('matches airpods with earbuds', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'White AirPods',
        category: 'Electronics',
        description: 'Charging case scuffed',
        location: 'Gym',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'White Earbuds',
        category: 'Electronics',
        description: 'Charging case scuffed',
        location: 'Gym',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });
  });

  describe('similarity calculations', () => {
    it('scores identical reports at 100', () => {
      const lost = makeItem({ id: 'lost-1', item_type: 'lost' });
      const found = makeItem({ id: 'found-1', item_type: 'found' });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });

    it('computes intermediate score for partially overlapping reports', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Blue JanSport Backpack',
        category: 'Bags & Backpacks',
        description: 'Laptop sleeve and water bottle',
        location: 'Main Library',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Blue Backpack',
        category: 'Bags & Backpacks',
        description: 'Water bottle inside pocket',
        location: 'Student Union',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBeGreaterThanOrEqual(50);
      expect(matches[0].score).toBeLessThan(100);
      expect(matches[0].confidenceLabel).toBe('Moderate Similarity');
    });

    it('returns no matches for completely unrelated items', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Silver Graphing Calculator',
        category: 'Electronics',
        description: 'TI-84 Plus with faded keypad',
        location: 'Math Building',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Red Wool Scarf',
        category: 'Clothing & Accessories',
        description: 'Knitted winter scarf with fringe',
        location: 'Dining Commons',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toEqual([]);
    });

    it('supports one-word item names when threshold is met', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Keys',
        category: 'Keys & Access Cards',
        description: 'Silver key',
        location: 'Quad',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Key',
        category: 'Keys & Access Cards',
        description: 'Brass doorknob',
        location: 'Cafeteria',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(60);
    });

    it('deduplicates repeated words so repetition does not inflate scores', () => {
      const lostSingle = makeItem({
        id: 'lost-single',
        item_type: 'lost',
        item_name: 'Blue Backpack',
      });
      const lostRepeated = makeItem({
        id: 'lost-repeat',
        item_type: 'lost',
        item_name: 'Blue Blue Backpack Backpack',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Blue Backpack',
      });

      const singleMatches = findPossibleMatches([lostSingle, found]);
      const repeatedMatches = findPossibleMatches([lostRepeated, found]);

      expect(singleMatches[0].score).toBe(repeatedMatches[0].score);
    });

    it('matches regardless of word ordering across token sets', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Backpack JanSport Blue',
        description: 'pocket bottle water zipper silver',
        location: 'Floor Second Library Main',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Blue JanSport Backpack',
        description: 'silver zipper water bottle pocket',
        location: 'Main Library Second Floor',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });

    it('uses bigram Dice fallback for minor name typos while rejecting unrelated short names', () => {
      const lostTypo = makeItem({
        id: 'lost-typo',
        item_type: 'lost',
        item_name: 'Backpak',
        category: 'Other',
        description: 'Unique item',
        location: 'Campus',
      });
      const foundExact = makeItem({
        id: 'found-exact',
        item_type: 'found',
        item_name: 'Backpack',
        category: 'Bags & Backpacks',
        description: 'Different text',
        location: 'Dorm',
      });

      const typoMatches = findPossibleMatches([lostTypo, foundExact]);
      expect(typoMatches).toHaveLength(1);
      expect(typoMatches[0].reasons).toContain(
        'Closely matching item name spelling',
      );

      const lostUmbrela = makeItem({
        id: 'lost-umbrela',
        item_type: 'lost',
        item_name: 'Umbrela',
        category: 'Other',
        description: 'Black handle',
        location: 'North Gate',
      });
      const foundUmbrella = makeItem({
        id: 'found-umbrella',
        item_type: 'found',
        item_name: 'Umbrella',
        category: 'Clothing & Accessories',
        description: 'Different text',
        location: 'South Hall',
      });

      const umbrellaMatches = findPossibleMatches([lostUmbrela, foundUmbrella]);
      expect(umbrellaMatches).toHaveLength(1);
      expect(umbrellaMatches[0].reasons).toContain(
        'Closely matching item name spelling',
      );

      const misleadingPairs: Array<[string, string]> = [
        ['Pen', 'Cup'],
        ['Card', 'Cart'],
        ['Coat', 'Boat'],
        ['Mouse', 'House'],
        ['Glass', 'Class'],
        ['Phone', 'Photo'],
      ];

      for (const [lostName, foundName] of misleadingPairs) {
        const lostShort = makeItem({
          id: `lost-${lostName}`,
          item_type: 'lost',
          item_name: lostName,
          category: 'Other',
          description: 'Alpha details',
          location: 'Hall A',
        });
        const foundShort = makeItem({
          id: `found-${foundName}`,
          item_type: 'found',
          item_name: foundName,
          category: 'Electronics',
          description: 'Beta details',
          location: 'Hall B',
        });

        expect(findPossibleMatches([lostShort, foundShort])).toEqual([]);
      }
    });
  });

  describe('matching rules', () => {
    it('only pairs LOST reports against FOUND reports and never same-type pairs', () => {
      const lost1 = makeItem({ id: 'lost-1', item_type: 'lost' });
      const lost2 = makeItem({ id: 'lost-2', item_type: 'lost' });
      const found1 = makeItem({ id: 'found-1', item_type: 'found' });
      const found2 = makeItem({ id: 'found-2', item_type: 'found' });

      expect(findPossibleMatches([lost1, lost2])).toEqual([]);
      expect(findPossibleMatches([found1, found2])).toEqual([]);

      const mixed = findPossibleMatches([lost1, lost2, found1, found2]);
      expect(mixed).toHaveLength(4);
      for (const match of mixed) {
        expect(match.lostItem.item_type).toBe('lost');
        expect(match.foundItem.item_type).toBe('found');
      }
    });

    it('rejects unrelated items that share only category and location without name or description similarity', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Wireless Mouse',
        category: 'Electronics',
        description: 'Logitech ergonomic matte black',
        location: 'Main Library',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'USB-C Charger',
        category: 'Electronics',
        description: 'White folding prongs adapter',
        location: 'Main Library',
      });

      expect(findPossibleMatches([lost, found])).toEqual([]);
    });

    it('matches items with different report dates and generates transparent reasons', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        report_date: '2026-12-01',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        report_date: '2026-12-10',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].reasons.length).toBeGreaterThanOrEqual(3);
      expect(
        matches[0].reasons.some((r) => r.startsWith('Similar item name')),
      ).toBe(true);
      expect(matches[0].reasons).toContain('Same category: Bags & Backpacks');
      expect(
        matches[0].reasons.some((r) =>
          r.startsWith('Matching description keywords:'),
        ),
      ).toBe(true);
      expect(
        matches[0].reasons.some((r) =>
          r.startsWith('Overlapping campus location'),
        ),
      ).toBe(true);
    });

    it('assigns High, Moderate, and Low Similarity confidence tiers and filters scores below 30', () => {
      // High (>= 75): 100
      const highLost = makeItem({ id: 'h-l', item_type: 'lost' });
      const highFound = makeItem({ id: 'h-f', item_type: 'found' });
      expect(findPossibleMatches([highLost, highFound])[0].confidenceLabel).toBe(
        'High Similarity',
      );

      // Moderate (50-74): name 40 + category 20 = 60
      const modLost = makeItem({
        id: 'm-l',
        item_type: 'lost',
        description: 'Red notebook',
        location: 'North Dorm',
      });
      const modFound = makeItem({
        id: 'm-f',
        item_type: 'found',
        description: 'Silver key',
        location: 'South Gym',
      });
      const modMatches = findPossibleMatches([modLost, modFound]);
      expect(modMatches[0].score).toBe(60);
      expect(modMatches[0].confidenceLabel).toBe('Moderate Similarity');

      // Low (30-49): name 40 + different category/desc/loc = 40
      const lowLost = makeItem({
        id: 'l-l',
        item_type: 'lost',
        category: 'Other',
        description: 'Red notebook',
        location: 'North Dorm',
      });
      const lowFound = makeItem({
        id: 'l-f',
        item_type: 'found',
        category: 'Bags & Backpacks',
        description: 'Silver key',
        location: 'South Gym',
      });
      const lowMatches = findPossibleMatches([lowLost, lowFound]);
      expect(lowMatches[0].score).toBe(40);
      expect(lowMatches[0].confidenceLabel).toBe('Low Similarity');

      // Below threshold (< 30): partial name ("Blue Umbrella" vs "Blue Bottle" -> jaccard 1/3, overlap 1/2 -> 0.408 * 40 = 16)
      const belowLost = makeItem({
        id: 'b-l',
        item_type: 'lost',
        item_name: 'Blue Umbrella',
        category: 'Other',
        description: 'Wood handle',
        location: 'North Dorm',
      });
      const belowFound = makeItem({
        id: 'b-f',
        item_type: 'found',
        item_name: 'Blue Bottle',
        category: 'Water Bottles & Personal Items',
        description: 'Stainless cap',
        location: 'South Gym',
      });
      expect(findPossibleMatches([belowLost, belowFound])).toEqual([]);
    });

    it('sorts suggestions descending by match score', () => {
      const lost = makeItem({ id: 'lost-1', item_type: 'lost' });
      const weakFound = makeItem({
        id: 'found-weak',
        item_type: 'found',
        category: 'Other',
        description: 'Unrelated description text',
        location: 'Remote Parking Lot',
      });
      const strongFound = makeItem({ id: 'found-strong', item_type: 'found' });

      const matches = findPossibleMatches([lost, weakFound, strongFound]);

      expect(matches).toHaveLength(2);
      expect(matches[0].foundItem.id).toBe('found-strong');
      expect(matches[1].foundItem.id).toBe('found-weak');
      expect(matches[0].score).toBeGreaterThan(matches[1].score);
    });
  });

  describe('edge cases', () => {
    it('handles missing image_url, empty descriptions, and empty locations', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        image_url: null,
        description: '',
        location: '',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        image_url: null,
        description: '',
        location: '',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(60);
    });

    it('handles special-character-only inputs without failing', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: '!!!@@@###',
        description: '$$$%%%',
        location: '---___',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: '***&&&',
        description: '((()))',
        location: '///\\\\\\',
      });

      expect(findPossibleMatches([lost, found])).toEqual([]);
    });

    it('handles very short item names such as ID', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'ID',
        category: 'Wallets & Student IDs',
        description: 'Campus card',
        location: 'Hall',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'ID',
        category: 'Wallets & Student IDs',
        description: 'Campus card',
        location: 'Hall',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(100);
    });

    it('handles similar item names across different categories with reduced score', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Apple Watch Band',
        category: 'Electronics',
        description: 'Black sport strap',
        location: 'Gym',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Apple Watch Band',
        category: 'Clothing & Accessories',
        description: 'Black sport strap',
        location: 'Gym',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].score).toBe(80);
    });

    it('documents potential misleading synonym collision (navy -> blue)', () => {
      const lost = makeItem({
        id: 'lost-1',
        item_type: 'lost',
        item_name: 'Old Navy Card',
        category: 'Wallets & Student IDs',
        description: 'Gift balance',
        location: 'Bookstore',
      });
      const found = makeItem({
        id: 'found-1',
        item_type: 'found',
        item_name: 'Blue Card',
        category: 'Wallets & Student IDs',
        description: 'Plastic card',
        location: 'Cafeteria',
      });

      const matches = findPossibleMatches([lost, found]);

      // Because CAMPUS_SYNONYMS maps "navy" -> "blue", "Old Navy Card" shares "blue" and "card" with "Blue Card"
      expect(matches).toHaveLength(1);
      expect(
        matches[0].reasons.some((r) => r.includes('blue, card')),
      ).toBe(true);
    });

    it('reports related categories and bigram-only campus location reasons when applicable', () => {
      const lost = makeItem({
        id: 'lost-rel',
        item_type: 'lost',
        item_name: 'Wireless Headphones',
        category: 'Personal Electronics',
        description: 'Black over-ear case',
        location: 'Cafeteria',
      });
      const found = makeItem({
        id: 'found-rel',
        item_type: 'found',
        item_name: 'Wireless Headphones',
        category: 'Audio Electronics',
        description: 'Black over-ear case',
        location: 'Cafetria',
      });

      const matches = findPossibleMatches([lost, found]);

      expect(matches).toHaveLength(1);
      expect(matches[0].reasons).toContain(
        'Related categories (Personal Electronics / Audio Electronics)',
      );
      expect(matches[0].reasons).toContain('Similar campus location');
    });
  });
});
