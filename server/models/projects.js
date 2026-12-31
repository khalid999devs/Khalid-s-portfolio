module.exports = (sequelize, DataTypes) => {
  const projects = sequelize.define('projects', {
    title: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    value: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    category: {
      type: DataTypes.STRING,
      defaultValue: 'all',
    },
    subtitle: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    overview: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    role: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    },
    siteLink: {
      type: DataTypes.STRING,
    },
    designLink: {
      type: DataTypes.STRING,
    },
    codeLink: {
      type: DataTypes.STRING,
    },
    // A JSON list of { url, label? }, written only through utils/projectFields.js.
    links: {
      type: DataTypes.TEXT,
      get() {
        try {
          const links = JSON.parse(this.getDataValue('links'));
          return Array.isArray(links) ? links : [];
        } catch {
          return [];
        }
      },
    },
    date: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    locationYear: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    techStack: {
      type: DataTypes.TEXT,
      defaultValue: '[]',
    },
    bannerImg: {
      type: DataTypes.STRING,
    },
    videos: {
      type: DataTypes.TEXT,
      defaultValue: '[]',
    },
    thumbnailContents: {
      type: DataTypes.TEXT,
      defaultValue: '[]',
    },
    sliderContents: {
      type: DataTypes.TEXT,
      defaultValue: '[]',
    },
    // Only the panel shows it, see readProjects in controllers/projects.js.
    hidden: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    displayOrder: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  });

  return projects;
};
