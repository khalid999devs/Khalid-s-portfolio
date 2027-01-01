const { readList } = require('../utils/storedJson');

module.exports = (sequelize, DataTypes) => {
  // A column that holds JSON as text, read and written as the value itself.
  const json = (name, fallback, type = DataTypes.TEXT) => ({
    type,
    allowNull: fallback === null,
    defaultValue: () => (fallback === null ? null : JSON.stringify(fallback)),
    get() {
      if (Array.isArray(fallback)) return readList(this.getDataValue(name));
      try {
        return JSON.parse(this.getDataValue(name)) ?? fallback;
      } catch {
        return fallback;
      }
    },
  });

  /** A blog post. Written only through utils/postFields.js. */
  const Post = sequelize.define(
    'Post',
    {
      slug: { type: DataTypes.STRING(160), allowNull: false },
      // Addresses the post had while it was public. They keep working.
      previousSlugs: json('previousSlugs', []),
      title: { type: DataTypes.STRING(200), allowNull: false, defaultValue: '' },
      summary: { type: DataTypes.STRING(320), allowNull: false, defaultValue: '' },
      body: { type: DataTypes.TEXT('medium'), allowNull: false, defaultValue: '' },
      cover: { type: DataTypes.STRING(512), allowNull: true },
      coverSize: json('coverSize', null, DataTypes.STRING(64)),
      coverAlt: { type: DataTypes.STRING(320), allowNull: false, defaultValue: '' },
      // For search results. Empty means the title and the summary.
      seoTitle: { type: DataTypes.STRING(200), allowNull: false, defaultValue: '' },
      seoDescription: { type: DataTypes.STRING(320), allowNull: false, defaultValue: '' },
      tags: json('tags', []),
      status: {
        type: DataTypes.ENUM('draft', 'published', 'trash'),
        allowNull: false,
        defaultValue: 'draft',
      },
      // Later than now on a published post means scheduled.
      publishedAt: { type: DataTypes.DATE, allowNull: true },
      readingMinutes: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      createdAt: { type: DataTypes.DATE(3), allowNull: false },
      updatedAt: { type: DataTypes.DATE(3), allowNull: false },
    },
    { indexes: [{ unique: true, fields: ['slug'] }, { fields: ['status', 'publishedAt'] }] }
  );

  return Post;
};
