module.exports = (sequelize, DataTypes) => {
  const settings = sequelize.define('settings', {
    technologies: {
      type: DataTypes.TEXT,
      defaultValue: '{}',
    },
    /**
     * URL-style relative path to the stored resume, e.g.
     * "uploads/assets/resume_<32 hex>.pdf". Null when none has been uploaded.
     */
    resume: {
      type: DataTypes.STRING(512),
      allowNull: true,
      defaultValue: null,
    },
    /** The filename of the download. The stored name is random. */
    resumeOriginalName: {
      type: DataTypes.STRING(255),
      allowNull: true,
      defaultValue: null,
    },
  });

  return settings;
};
