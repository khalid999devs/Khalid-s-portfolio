module.exports = (sequelize, DataTypes) => {
  const text = (length) => ({ type: DataTypes.STRING(length), allowNull: true });

  /** One message from /contact. Written only through utils/messageFields.js. */
  const Message = sequelize.define(
    'Message',
    {
      sendKey: { type: DataTypes.CHAR(36), allowNull: false },
      kind: { type: DataTypes.ENUM('role', 'project', 'other'), allowNull: false },
      name: { type: DataTypes.STRING(80), allowNull: false },
      email: { type: DataTypes.STRING(254), allowNull: false },
      message: { type: DataTypes.TEXT, allowNull: false },
      company: text(120),
      role: text(120),
      terms: text(16),
      // Several words, separated by commas.
      building: text(64),
      // 'held' looked like a machine wrote it. It is kept and never mailed.
      box: {
        type: DataTypes.ENUM('inbox', 'archive', 'held'),
        allowNull: false,
        defaultValue: 'inbox',
      },
      readAt: { type: DataTypes.DATE, allowNull: true },
      mailState: {
        type: DataTypes.ENUM('waiting', 'sent', 'failed', 'off'),
        allowNull: false,
        defaultValue: 'waiting',
      },
      mailTries: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      nextMailAt: { type: DataTypes.DATE, allowNull: true },
      mailedAt: { type: DataTypes.DATE, allowNull: true },
      mailError: text(255),
    },
    {
      tableName: 'Messages',
      indexes: [
        { unique: true, fields: ['sendKey'] },
        { fields: ['box', 'createdAt'] },
        { fields: ['mailState', 'nextMailAt'] },
      ],
    }
  );

  return Message;
};
