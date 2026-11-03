const fs = require('fs');
let code = fs.readFileSync('scripts/setup-production-schema.js', 'utf8');

const faqSchema = `
    // FAQ Items table
    const hasFaqTable = await db.schema.hasTable('faq_items');
    if (!hasFaqTable) {
      console.log('📝 Creating faq_items table...');
      await db.schema.createTable('faq_items', (t) => {
        t.increments('id').primary();
        t.text('question').notNullable();
        t.text('answer').notNullable();
        t.integer('orderIndex').defaultTo(0);
        t.boolean('isActive').defaultTo(true);
        t.timestamp('createdAt').defaultTo(db.fn.now());
        t.timestamp('updatedAt').defaultTo(db.fn.now());
      });
      console.log('✅ faq_items table created');
    } else {
      console.log('⏭️  faq_items table sudah ada');
    }
`;

const portfolioSchema = `
    // Portfolio Items table
    const hasPortfolioTable = await db.schema.hasTable('portfolio_items');
    if (!hasPortfolioTable) {
      console.log('📝 Creating portfolio_items table...');
      await db.schema.createTable('portfolio_items', (t) => {
        t.increments('id').primary();
        t.string('title').notNullable();
        t.string('category').notNullable();
        t.string('image').notNullable();
        t.boolean('isActive').defaultTo(true);
        t.timestamp('createdAt').defaultTo(db.fn.now());
        t.timestamp('updatedAt').defaultTo(db.fn.now());
      });
      console.log('✅ portfolio_items table created');
    } else {
      console.log('⏭️  portfolio_items table sudah ada');
    }
`;

if (!code.includes('faq_items')) {
  code = code.replace("console.log('✅ store_settings table created');\n    }", "console.log('✅ store_settings table created');\n    }\n" + faqSchema + "\n" + portfolioSchema);
  fs.writeFileSync('scripts/setup-production-schema.js', code);
  console.log('Replaced successfully');
}
