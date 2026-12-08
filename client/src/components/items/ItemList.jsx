import { ItemRow } from './ItemRow.jsx';
import styles from './ItemList.module.css';

export function ItemList({ items }) {
  return (
    <div className={styles.list}>
      {items.map((item) => (
        <div key={item._id} className={styles.rowWrap}>
          <ItemRow item={item} />
        </div>
      ))}
    </div>
  );
}
