import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import PropTypes from 'prop-types';
import { MdDelete, MdDeleteSweep } from 'react-icons/md';
import { reqs } from '../../axios/requests';
import { wordsFor } from '../../axios/words';
import Question from './Blog/Question';

// What was sent, under the composer of the Mail & SMS page.

const PAGE_SIZE = 10;

const STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'succeeded', label: 'Succeeded' },
  { value: 'partial', label: 'Partly delivered' },
  { value: 'failed', label: 'Failed' },
];

const KINDS = [
  { value: '', label: 'Single and bulk' },
  { value: 'single', label: 'Single only' },
  { value: 'bulk', label: 'Bulk reports' },
];

/** Orange for partial: a batch that mostly worked is not a failure. */
const STATUS_STYLES = {
  succeeded: { text: 'text-green-500', dot: 'bg-green-500', label: 'Delivered' },
  partial: { text: 'text-orange-300', dot: 'bg-orange-400', label: 'Partly delivered' },
  failed: { text: 'text-red-400', dot: 'bg-red-400', label: 'Failed' },
};

const selectClass =
  'bg-body-main/40 border border-secondary-main/50 rounded-md px-3 py-2 text-sm outline-none focus:border-onPrimary-main transition-all duration-300';

const cell = 'py-3.5 pr-8';

const entries = (count) => `${count} ${count === 1 ? 'entry' : 'entries'}`;

/** `channel` is 'email' or 'sms'. A new `refreshToken` reads the list again, after a send above. */
const DeliveryTable = ({ title, channel, searchTerm, refreshToken, setPopup }) => {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, matched: 0 });
  const [totals, setTotals] = useState({ all: 0, failed: 0 });
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  // What is about to be deleted: the request and the words for the question.
  const [asked, setAsked] = useState(null);
  const latest = useRef(0);

  // A filter change invalidates the page number.
  const filters = JSON.stringify([searchTerm, status, kind]);
  const [seenFilters, setSeenFilters] = useState(filters);
  if (filters !== seenFilters) {
    setSeenFilters(filters);
    setPage(1);
  }

  const load = useCallback(async () => {
    const turn = ++latest.current;
    setLoading(true);
    try {
      const { data } = await axios.get(reqs.GET_LOGS, {
        params: {
          q: searchTerm || undefined,
          channel,
          status: status || undefined,
          kind: kind || undefined,
          page,
          pageSize: PAGE_SIZE,
        },
      });
      if (turn !== latest.current) return;
      setRows(data.result);
      setPagination(data.pagination);
      setTotals(data.totals);
      // Per page: holding offscreen ids would delete rows you cannot see.
      setSelected(new Set());
      // The last page is gone once its rows are deleted.
      if (page > data.pagination.pages) setPage(data.pagination.pages);
    } catch (error) {
      if (turn === latest.current) setPopup({ text: wordsFor(error), type: 'error', state: true });
    } finally {
      if (turn === latest.current) setLoading(false);
    }
    // refreshToken is depended on, not read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, channel, status, kind, page, refreshToken, setPopup]);

  useEffect(() => {
    // Debounced: one request per keystroke would not scale.
    const id = setTimeout(load, 250);
    return () => clearTimeout(id);
  }, [load]);

  const allOnPageSelected = rows.length > 0 && rows.every((r) => selected.has(r.id));

  const toggleRow = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAllOnPage = () =>
    setSelected((current) =>
      allOnPageSelected ? new Set() : new Set([...current, ...rows.map((r) => r.id)])
    );

  const remove = async () => {
    try {
      const { data } = await axios.delete(reqs.GET_LOGS, { data: asked.body });
      setPopup({ text: data.msg, type: 'success', state: true });
    } catch (error) {
      throw new Error(wordsFor(error), { cause: error });
    }
    setAsked(null);
    await load();
  };

  const removeSelected = () => setAsked({ body: { ids: [...selected] }, text: `Delete ${entries(selected.size)}?` });

  const removeOne = (row) =>
    setAsked({ body: { ids: [row.id] }, text: `Delete the entry for ${row.recipient || 'this recipient'}?` });

  /** Everything matching the current filter, not only the visible page. */
  const removeAllMatching = () =>
    setAsked({
      body: { all: true, channel, status: status || undefined, kind: kind || undefined, q: searchTerm || undefined },
      text: `Delete ${isNarrowed ? 'the' : 'all'} ${entries(pagination.matched)}${isNarrowed ? ' that match' : ` of ${channel === 'sms' ? 'SMS' : 'email'}`}?`,
    });

  const isNarrowed = Boolean(status || kind || searchTerm);

  return (
    <div className='box-big-shadow bg-primary-dark rounded-xl p-6 grid gap-4'>
      <div className='flex flex-wrap items-center justify-between gap-3 border-b border-secondary-main/30 pb-4'>
        <div className='flex items-baseline gap-3'>
          <h2 className='text-md'>{title}</h2>
          <span className='text-secondary-light text-xs text-montreal-mono'>
            {totals.all} sent
            {totals.failed > 0 && (
              <span className='text-red-400'> · {totals.failed} failed</span>
            )}
          </span>
        </div>

        <div className='flex flex-wrap items-center gap-3'>
          {selected.size > 0 && (
            <button
              type='button'
              onClick={removeSelected}
              disabled={loading}
              className='flex items-center gap-2 text-sm px-3 py-2 rounded-md border border-red-600 transition-all duration-300 hover:bg-red-600 disabled:opacity-40'
            >
              <MdDelete /> Delete {selected.size} selected
            </button>
          )}
          {pagination.matched > 0 && (
            <button
              type='button'
              onClick={removeAllMatching}
              disabled={loading}
              title='Deletes every entry matching the current filter, not just this page'
              className='flex items-center gap-2 text-sm px-3 py-2 rounded-md border border-secondary-main/50 text-secondary-light transition-all duration-300 hover:border-red-600 hover:text-red-400 disabled:opacity-40'
            >
              <MdDeleteSweep /> Delete {isNarrowed ? 'the' : 'all'} {pagination.matched}
            </button>
          )}

              <select
                className={selectClass}
                aria-label='Single or bulk'
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                {KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
              <select
                className={selectClass}
                aria-label='Status'
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
        </div>
      </div>

      <div className='overflow-x-auto'>
        <table className='w-full text-sm border-collapse'>
          <thead>
            <tr className='text-secondary-light text-[11px] uppercase text-montreal-mono'>
              <th className='py-3 pr-4 w-8'>
                <input
                  type='checkbox'
                  checked={allOnPageSelected}
                  onChange={toggleAllOnPage}
                  disabled={rows.length === 0}
                  aria-label='Select everything on this page'
                  title='Select everything on this page'
                  className='accent-onPrimary-main cursor-pointer'
                />
              </th>
              <th className={`text-left font-normal ${cell}`}>When</th>
              <th className={`text-left font-normal ${cell}`}>
                {channel === 'sms' ? 'Number' : 'Recipient'}
              </th>
              <th className={`text-left font-normal ${cell}`}>
                {channel === 'sms' ? 'Length' : 'Subject'}
              </th>
              <th className={`text-left font-normal ${cell}`}>Status</th>
              <th className={`text-left font-normal ${cell}`}>Detail</th>
              <th className='py-3 w-10' />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className='py-8 text-secondary-light text-center'>
                  {loading ? 'Loading...' : 'Nothing to show.'}
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr
                  key={row.id}
                  className={`border-t border-secondary-main/25 align-top transition-colors duration-200 ${
                    selected.has(row.id)
                      ? 'bg-onPrimary-main/10'
                      : // Zebra striping. Rows of similar looking text run
                        // together without it, which is what made this hard to
                        // read at a glance.
                        index % 2 === 1
                        ? 'bg-body-main/20 hover:bg-body-main/40'
                        : 'hover:bg-body-main/30'
                  }`}
                >
                  <td className='py-3.5 pr-4'>
                    <input
                      type='checkbox'
                      checked={selected.has(row.id)}
                      aria-label={`Select the entry for ${row.recipient || 'nobody'}`}
                      onChange={() => toggleRow(row.id)}
                      className='accent-onPrimary-main cursor-pointer'
                    />
                  </td>
                  <td className={`${cell} whitespace-nowrap text-secondary-light text-xs`}>
                    {new Date(row.createdAt).toLocaleString()}
                  </td>
                  <td className={`${cell} break-all`}>
                    {/* No wrap: the count must stay beside the badge. */}
                    <span className='flex items-center gap-2 whitespace-nowrap'>
                      {row.kind === 'bulk' && (
                        <span className='text-[10px] uppercase text-montreal-mono px-1.5 py-0.5 rounded border border-onPrimary-main/50 text-onPrimary-main'>
                          Bulk
                        </span>
                      )}
                      {row.recipient || '—'}
                    </span>
                  </td>
                  <td className={`${cell} break-all`}>{row.subject || '—'}</td>
                  <td className={cell}>
                    <span
                      className={`inline-flex items-center gap-1.5 ${
                        (STATUS_STYLES[row.status] || STATUS_STYLES.failed).text
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          (STATUS_STYLES[row.status] || STATUS_STYLES.failed).dot
                        }`}
                      />
                      {(STATUS_STYLES[row.status] || STATUS_STYLES.failed).label}
                    </span>
                    {row.kind === 'bulk' && row.recipientCount != null && (
                      <span className='block text-xs text-secondary-light text-montreal-mono mt-1'>
                        {row.succeededCount} of {row.recipientCount}
                      </span>
                    )}
                  </td>
                  <td className={`${cell} text-secondary-light break-all`}>
                    {row.detail || row.providerCode || '—'}
                    {row.durationMs != null && (
                      <span className='text-xs'> ({row.durationMs}ms)</span>
                    )}
                  </td>
                  <td className='py-3.5 text-right'>
                    <button
                      type='button'
                      onClick={() => removeOne(row)}
                      disabled={loading}
                      aria-label='Delete this entry'
                      title='Delete this entry'
                      className='p-1.5 rounded text-secondary-light transition-all duration-300 hover:text-red-400 hover:bg-body-main/60 disabled:opacity-30'
                    >
                      <MdDelete />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination.pages > 1 && (
        <div className='flex items-center justify-between gap-3 pt-1'>
          <span className='text-secondary-light text-xs text-montreal-mono'>
            Page {pagination.page} of {pagination.pages} · {pagination.matched} matching
          </span>
          <div className='flex items-center gap-2'>
            <button
              type='button'
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className='text-sm px-3 py-1.5 rounded-md border border-secondary-main/50 transition-all duration-300 hover:border-onPrimary-main disabled:opacity-40'
            >
              Previous
            </button>
            <button
              type='button'
              disabled={page >= pagination.pages || loading}
              onClick={() => setPage((p) => p + 1)}
              className='text-sm px-3 py-1.5 rounded-md border border-secondary-main/50 transition-all duration-300 hover:border-onPrimary-main disabled:opacity-40'
            >
              Next
            </button>
          </div>
        </div>
      )}

      {asked && (
        <Question title={asked.text} yes='Delete' danger onYes={remove} onClose={() => setAsked(null)}>
          <p>Only the record of it. There is no way back.</p>
        </Question>
      )}
    </div>
  );
};

DeliveryTable.propTypes = {
  title: PropTypes.string.isRequired,
  channel: PropTypes.oneOf(['email', 'sms']).isRequired,
  searchTerm: PropTypes.string.isRequired,
  refreshToken: PropTypes.number.isRequired,
  setPopup: PropTypes.func.isRequired,
};

export default DeliveryTable;
