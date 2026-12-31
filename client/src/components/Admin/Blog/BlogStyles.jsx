import css from './blog.css?inline';

/** Inside the admin chunk: the public stylesheet stays free of these rules. */
const BlogStyles = () => (
  <style href='admin-blog' precedence='medium'>
    {css}
  </style>
);

export default BlogStyles;
