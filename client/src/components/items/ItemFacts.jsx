import { useMeta } from '../../context/MetaContext.jsx';
import { formatDate, formatStatusLabel } from '../../utils/format.js';
import { StatusLabel } from '../ui/StatusLabel.jsx';
import styles from './ItemFacts.module.css';

export function ItemFacts({ item }) {
  const { categoryLabel, zoneLabel, floorLabel, desk } = useMeta();

  const floorText = item.floor ? floorLabel(item.floor) : '';
  const locationDetailText = item.locationDetail ? item.locationDetail.trim() : '';
  const heldAtText =
    item.type === 'found'
      ? item.heldAt === 'at-desk'
        ? `At desk (${desk?.name || 'Security desk, Admin building'})`
        : 'With finder'
      : '';

  return (
    <table className={styles.table}>
      <tbody>
        <tr>
          <th scope="row">Type</th>
          <td>
            <StatusLabel status={item.type} />
          </td>
        </tr>
        <tr>
          <th scope="row">Category</th>
          <td>{categoryLabel(item.category)}</td>
        </tr>
        <tr>
          <th scope="row">Where</th>
          <td>
            {item.zone === 'other' && locationDetailText
              ? locationDetailText
              : zoneLabel(item.zone)}
          </td>
        </tr>
        {floorText && (
          <tr>
            <th scope="row">Floor</th>
            <td>{floorText}</td>
          </tr>
        )}
        {locationDetailText && item.zone !== 'other' && (
          <tr>
            <th scope="row">Location detail</th>
            <td>{locationDetailText}</td>
          </tr>
        )}
        <tr>
          <th scope="row">When</th>
          <td>{formatDate(item.date)}</td>
        </tr>
        {heldAtText && (
          <tr>
            <th scope="row">Held at</th>
            <td>{heldAtText}</td>
          </tr>
        )}
        {item.detailsHidden ? (
          <tr>
            <th scope="row">Details</th>
            <td>Details hidden for security. Claim with proof of ownership at the Security desk.</td>
          </tr>
        ) : (
          <>
            {item.color && (
              <tr>
                <th scope="row">Color</th>
                <td>{item.color}</td>
              </tr>
            )}
            {item.brand && (
              <tr>
                <th scope="row">Brand</th>
                <td>{item.brand}</td>
              </tr>
            )}
          </>
        )}
        <tr>
          <th scope="row">Status</th>
          <td>
            <StatusLabel status={item.status} label={formatStatusLabel(item.status)} />
          </td>
        </tr>
      </tbody>
    </table>
  );
}
