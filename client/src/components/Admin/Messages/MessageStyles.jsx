import css from './messages.css?inline';

/** Inside the admin chunk, like the styles of the blog. */
const MessageStyles = () => (
  <style href='admin-messages' precedence='medium'>
    {css}
  </style>
);

export default MessageStyles;
