/** Further assessment problems for the original three areas, so their pools last longer. */
import { build, table, world } from './kit';

const books = table('books', 'id:i! title:t shelf:t? pages:i year:i');
const library = world(
  [books],
  ['the sample data', 'basic', { books: '1,Atlas,A,300,1999;2,Brine,~,120,2015;3,Cedar,B,300,2020;4,Delta,A,90,2021;5,Ember,~,450,1980' }],
  ['values exactly on the limits', 'boundary', { books: '1,Fable,C,100,2000;2,Grove,~,300,2000;3,Haven,C,101,1999;4,Iris,D,299,2001;5,Jetty,~,99,2010' }],
  ['equal page counts and several unshelved', 'ties nulls', { books: '1,Kiln,~,200,2005;2,Lark,E,200,2005;3,Moss,~,200,1990;4,Nook,E,80,2024;5,Opal,F,500,2002' }],
);

const bills = table('bills', 'id:i! flat:t kind:t amount:i? paid:i');
const rent = world(
  [bills],
  ['the sample data', 'basic', { bills: '1,1A,water,30,1;2,1A,power,50,0;3,2B,water,20,1;4,2B,power,~,0;5,3C,water,25,1' }],
  ['a flat with no known amounts', 'nulls', { bills: '1,4D,water,~,0;2,4D,power,~,0;3,5E,water,60,0;4,5E,power,40,0;5,6F,gas,10,1;6,6F,gas,15,1' }],
  ['one flat with many unpaid bills', 'one_to_many', { bills: '1,7G,water,10,0;2,7G,power,10,0;3,7G,gas,10,0;4,8H,water,100,1;5,9J,power,70,0;6,9J,gas,~,1' }],
);

const vets = table('vets', 'id:i! vet:t');
const visits = table('visits', 'id:i! vet_id:i? animal:t fee:i');
const clinic = world(
  [vets, visits],
  ['the sample data', 'basic', { vets: '1,Ng;2,Ortiz;3,Park', visits: '1,1,cat,40;2,1,dog,60;3,2,dog,150' }],
  ['visits with no vet recorded', 'nulls unmatched_rows', { vets: '4,Quist;5,Reid', visits: '1,4,hen,20;2,~,ox,200;3,4,pig,90;4,4,cow,120' }],
  ['nobody has a large fee', 'empty', { vets: '6,Shah;7,Tan;8,Ueda', visits: '1,6,rat,15;2,7,cat,25;3,7,cat,35' }],
);

export const MORE_EXERCISES = [
  ...build('filtering', library, [
    {
      id: 'm-filter-shelving', role: 'mastery', unit: 'nulls', level: 'medium', needs: 'nulls logic precedence sorting',
      title: 'Books to shelve first', ask: 'Find books that have no shelf and are either longer than 100 pages or published after 2000. Longest first; equal lengths in title order.',
      out: 'title pages', order: [1, 0],
      sql: 'SELECT title, pages FROM books WHERE shelf IS NULL AND (pages > 100 OR year > 2000) ORDER BY pages DESC, title',
      alt: 'SELECT title, pages FROM books WHERE (shelf IS NULL AND pages > 100) OR (shelf IS NULL AND year > 2000) ORDER BY pages DESC, title',
      wrong: [['SELECT title, pages FROM books WHERE shelf IS NULL AND pages > 100 OR year > 2000 ORDER BY pages DESC, title', 'ungrouped OR'], ["SELECT title, pages FROM books WHERE shelf = '' AND (pages > 100 OR year > 2000) ORDER BY pages DESC, title", 'treats unknown as empty text']],
      hints: ['One requirement always applies; the other is a choice.', 'Test the missing value properly and group the alternatives.', 'shelf IS NULL AND (... OR ...) ORDER BY pages DESC, title'],
      why: 'Parentheses make the shelf test apply to both alternatives.',
    },
    {
      id: 'r-filter-older', role: 'review', unit: 'nulls', level: 'medium', needs: 'nulls logic precedence sorting',
      title: 'Not on shelf A', ask: 'List books that are not on shelf A (including those with no shelf) and have between 100 and 300 pages inclusive, oldest first, then by title.',
      out: 'title year', order: [1, 0],
      sql: "SELECT title, year FROM books WHERE (shelf <> 'A' OR shelf IS NULL) AND pages BETWEEN 100 AND 300 ORDER BY year, title",
      alt: "SELECT title, year FROM books WHERE COALESCE(shelf, '') <> 'A' AND pages >= 100 AND pages <= 300 ORDER BY year, title",
      wrong: [["SELECT title, year FROM books WHERE shelf <> 'A' AND pages BETWEEN 100 AND 300 ORDER BY year, title", 'drops unshelved books'], ["SELECT title, year FROM books WHERE shelf <> 'A' OR shelf IS NULL AND pages BETWEEN 100 AND 300 ORDER BY year, title", 'ungrouped OR']],
      hints: ['A comparison with an unknown shelf is not true.', 'Include the unknown case explicitly, grouped with the comparison.', "(shelf <> 'A' OR shelf IS NULL) AND pages BETWEEN ... AND ..."],
      why: 'Rows with NULL need their own test.',
    },
  ]),
  ...build('aggregation', rent, [
    {
      id: 'm-agg-arrears', role: 'mastery', unit: 'conditional', level: 'hard', needs: 'grouping conditional aggnulls',
      title: 'Arrears by flat', ask: 'For every flat, show the total amount still unpaid (paid is 0). Flats with nothing owing, or only unknown amounts, show 0.',
      out: 'flat owed',
      sql: 'SELECT flat, COALESCE(sum(CASE WHEN paid = 0 THEN amount END), 0) FROM bills GROUP BY flat',
      alt: 'SELECT flat, total(amount * (1 - paid)) FROM bills GROUP BY flat',
      wrong: [['SELECT flat, sum(CASE WHEN paid = 0 THEN amount END) FROM bills GROUP BY flat', 'NULL instead of 0'], ['SELECT flat, COALESCE(sum(amount), 0) FROM bills WHERE paid = 0 GROUP BY flat', 'flats with nothing owing disappear']],
      hints: ['Every flat must stay, but only some amounts count.', 'Put the condition inside the sum and handle an empty sum.', 'COALESCE(sum(CASE WHEN paid = 0 THEN amount END), 0)'],
      why: 'Filtering inside the aggregate keeps all groups.',
    },
    {
      id: 'r-agg-busy-flats', role: 'review', unit: 'having', level: 'medium', needs: 'grouping counting having',
      title: 'Several unpaid bills', ask: 'Show flats with two or more unpaid bills (paid is 0), with the number of unpaid bills.',
      out: 'flat unpaid',
      sql: 'SELECT flat, count(*) FROM bills WHERE paid = 0 GROUP BY flat HAVING count(*) >= 2',
      alt: 'SELECT flat, sum(paid = 0) AS n FROM bills GROUP BY flat HAVING n > 1',
      wrong: [['SELECT flat, count(*) FROM bills GROUP BY flat HAVING count(*) >= 2', 'counts paid bills too'], ['SELECT flat, count(amount) FROM bills WHERE paid = 0 GROUP BY flat HAVING count(amount) >= 2', 'skips bills with unknown amounts']],
      hints: ['One condition is about rows, the other about groups.', 'Filter rows first, then groups.', 'WHERE paid = 0 GROUP BY flat HAVING count(*) ...'],
      why: 'WHERE picks the bills; HAVING picks the flats.',
    },
  ]),
  ...build('joins', clinic, [
    {
      id: 'm-join-large-fees', role: 'mastery', unit: 'on-where', level: 'hard', needs: 'outer onwhere grouping',
      title: 'Large fees per vet', ask: 'For every vet, count their visits with a fee of 90 or more, including vets with none.',
      out: 'vet large_visits',
      sql: 'SELECT v.vet, count(s.id) FROM vets v LEFT JOIN visits s ON s.vet_id = v.id AND s.fee >= 90 GROUP BY v.id, v.vet',
      alt: 'SELECT vet, (SELECT count(*) FROM visits s WHERE s.vet_id = v.id AND s.fee >= 90) FROM vets v',
      wrong: [['SELECT v.vet, count(s.id) FROM vets v LEFT JOIN visits s ON s.vet_id = v.id WHERE s.fee >= 90 GROUP BY v.id, v.vet', 'WHERE removes vets'], ['SELECT v.vet, count(*) FROM vets v LEFT JOIN visits s ON s.vet_id = v.id AND s.fee >= 90 GROUP BY v.id, v.vet', 'counts the empty row']],
      hints: ['No vet may disappear.', 'Decide where the fee condition belongs in an outer join.', 'LEFT JOIN ... ON ... AND s.fee >= 90, then count a visit column'],
      why: 'A condition in ON restricts matches without removing vets.',
    },
    {
      id: 'r-join-vet-income', role: 'review', unit: 'left-join', level: 'medium', needs: 'outer grouping',
      title: 'Income per vet', ask: 'Show the total fees of every vet, 0 for a vet with no visits.',
      out: 'vet income',
      sql: 'SELECT v.vet, COALESCE(sum(s.fee), 0) FROM vets v LEFT JOIN visits s ON s.vet_id = v.id GROUP BY v.id, v.vet',
      alt: 'SELECT vet, total(fee) FROM vets LEFT JOIN visits ON visits.vet_id = vets.id GROUP BY vets.id, vet',
      wrong: [['SELECT v.vet, sum(s.fee) FROM vets v JOIN visits s ON s.vet_id = v.id GROUP BY v.id, v.vet', 'vets without visits lost'], ['SELECT v.vet, sum(s.fee) FROM vets v LEFT JOIN visits s ON s.vet_id = v.id GROUP BY v.id, v.vet', 'NULL instead of 0']],
      hints: ['Start from the vets.', 'Keep all vets and handle the missing sum.', 'vets LEFT JOIN visits ... COALESCE(sum(...), 0)'],
      why: 'The outer join keeps every vet; COALESCE turns no fees into 0.',
    },
  ]),
];
