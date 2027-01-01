module.exports = (sequelize, DataTypes) => {
  /**
   * One row per page view, without IP address, user agent or cookie.
   *
   * `visitorHash` only tells one person refreshing from ten people arriving. Its
   * salt changes every day, so nobody can link two days, not even with the
   * database.
   */
  const Visit = sequelize.define(
    'Visit',
    {
      path: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      /** Coarse bucket: 'desktop' | 'tablet' | 'mobile'. */
      device: {
        type: DataTypes.STRING(16),
        allowNull: true,
      },
      /** Referrer host only, never the full URL with its query string. */
      referrerHost: {
        type: DataTypes.STRING(128),
        allowNull: true,
      },
      visitorHash: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
    },
    {
      indexes: [{ fields: ['createdAt'] }, { fields: ['path'] }],
    }
  );

  return Visit;
};
