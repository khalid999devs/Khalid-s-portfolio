module.exports = (sequelize, DataTypes) => {
  /**
   * Key and value for choices an administrator makes at runtime, such as how long
   * visits are kept. Site content is in `settings`.
   */
  const AppSetting = sequelize.define('AppSetting', {
    key: {
      type: DataTypes.STRING(64),
      allowNull: false,
      primaryKey: true,
    },
    value: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  });

  return AppSetting;
};
