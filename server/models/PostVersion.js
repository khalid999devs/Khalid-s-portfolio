/** An earlier text of a post. Written and read through utils/postVersions.js. */
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'PostVersion',
    {
      postId: { type: DataTypes.INTEGER, allowNull: false },
      title: { type: DataTypes.STRING(200), allowNull: false, defaultValue: '' },
      body: { type: DataTypes.TEXT('medium'), allowNull: false },
      savedAt: { type: DataTypes.DATE(3), allowNull: false },
    },
    { timestamps: false, indexes: [{ fields: ['postId', 'savedAt'] }] }
  );
