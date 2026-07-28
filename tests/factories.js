const { faker } = require('@faker-js/faker');
const { Product, Category } = require('../src/models/product');
let productSequence = 0;

class ProductFactory {
  static build(overrides = {}) {
    const product = {
      id: faker.number.int({ min: 1, max: 1000 }),
      name: `Test Product ${Date.now()}-${++productSequence}`,
      description: faker.lorem.paragraph(),
      price: parseFloat(
        faker.commerce.price({
          min: 0.5,
          max: 2000.0,
          dec: 2
        })
      ),
      available: faker.datatype.boolean(),
      category: faker.helpers.arrayElement([
        Category.UNKNOWN,
        Category.CLOTHS,
        Category.FOOD,
        Category.HOUSEWARES,
        Category.AUTOMOTIVE,
        Category.TOOLS
      ])
    };

    return Object.assign(product, overrides);
  }

  static buildList(count, overrides = {}) {
    return Array.from(
      { length: count },
      () => this.build(overrides)
    );
  }

  static async create(overrides = {}) {
    const productData = this.build(overrides);
    delete productData.id;
    return await Product.create(productData);
  }

  static async createList(count, overrides = {}) {
    const productList = this.buildList(count, overrides);
    productList.forEach((product) => delete product.id);
    return await Product.bulkCreate(productList);
  }
}

module.exports = { ProductFactory };