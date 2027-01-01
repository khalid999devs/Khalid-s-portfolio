import css from './lab.css?inline';

/** Only these pages load them. */
const LabStyles = () => (
  <style href='admin-lab' precedence='medium'>
    {css}
  </style>
);

export default LabStyles;
