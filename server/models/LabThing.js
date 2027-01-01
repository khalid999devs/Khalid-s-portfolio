module.exports = (sequelize, DataTypes) => {
  // A column that holds JSON as text, read and written as the value itself.
  const json = (name, fallback, type = DataTypes.TEXT) => ({
    type,
    allowNull: true,
    get() {
      try {
        return JSON.parse(this.getDataValue(name)) ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(value) {
      this.setDataValue(name, value == null ? null : JSON.stringify(value));
    },
  });

  /** A thing in the coding lab. Written only through utils/labFields.js. */
  return sequelize.define(
    'LabThing',
    {
      slug: { type: DataTypes.STRING(160), allowNull: false },
      // Addresses it had while visitors could see it. They keep working.
      previousSlugs: json('previousSlugs', []),
      // The part of the site it is, for the ones that are played there. NULL for the owner's own.
      builtin: { type: DataTypes.STRING(24), allowNull: true },
      name: { type: DataTypes.STRING(80), allowNull: false },
      line: { type: DataTypes.STRING(160), allowNull: false, defaultValue: '' },
      // For search results and chats. Empty means the line.
      description: { type: DataTypes.STRING(320), allowNull: false, defaultValue: '' },
      body: { type: DataTypes.TEXT('medium'), allowNull: false, defaultValue: '' },
      picture: { type: DataTypes.STRING(512), allowNull: true },
      pictureSize: json('pictureSize', null, DataTypes.STRING(64)),
      links: json('links', []),
      hidden: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      displayOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      // The first time a visitor could see it.
      shownAt: { type: DataTypes.DATE, allowNull: true },
      createdAt: { type: DataTypes.DATE(3), allowNull: false },
      updatedAt: { type: DataTypes.DATE(3), allowNull: false },
    },
    { indexes: [{ unique: true, fields: ['slug'] }, { unique: true, fields: ['builtin'] }] }
  );
};
