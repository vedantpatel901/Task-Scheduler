class CrudRepository {
  constructor(model) {
    this.model = model;
  }

  create(data) {
    return this.model.create(data);
  }

  findById(id) {
    return this.model.findByPk(id);
  }

  findAndCountAll(options = {}) {
    return this.model.findAndCountAll(options);
  }

  async update(id, data) {
    const [count, rows] = await this.model.update(data, {
      where: { id },
      returning: true,
    });
    return count ? rows[0] : null;
  }
}

module.exports = CrudRepository;