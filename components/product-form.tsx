import { saveProduct } from "@/app/actions/staff";

export function ProductForm({
  categories,
  owner,
}: {
  categories: { id: string; name: string }[];
  owner?: boolean;
}) {
  return (
    <form action={saveProduct} className="panel" style={{ marginBottom: 16 }}>
      <h3>{owner ? "Create product" : "Add product"}</h3>
      <div className="formgrid">
        <div className="field"><label>Product name</label><input name="name" required /></div>
        <div className="field"><label>SKU</label><input name="sku" required placeholder="WW-105" /></div>
        <div className="field">
          <label>Category</label>
          <select name="categoryId" required>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </div>
        <div className="field"><label>Colour</label><input name="color" required /></div>
        <div className="field"><label>Sizes, comma separated</label><input name="sizes" required placeholder="S, M, L, XL" /></div>
        <div className="field"><label>Stock per size</label><input name="stock" type="number" min={0} defaultValue={0} /></div>
        <div className="field"><label>MRP (₹)</label><input name="mrp" type="number" min={0} step="1" required /></div>
        <div className="field"><label>Selling price (₹)</label><input name="sale" type="number" min={0} step="1" required /></div>
        <div className="field full"><label>Image URL</label><input name="imageUrl" placeholder="https://" /></div>
        <div className="field"><label>Fabric</label><input name="fabric" /></div>
        <div className="field"><label>Care</label><input name="care" /></div>
        <div className="field full"><label>Description</label><textarea name="description" rows={3} /></div>
        {owner ? (
          <div className="field">
            <label>Status</label>
            <select name="status"><option value="active">Active</option><option value="draft">Draft</option></select>
          </div>
        ) : null}
      </div>
      {!owner ? <div className="notice">This product stays pending until the owner approves it for the storefront.</div> : null}
      <button className="btn solid" type="submit">Save product</button>
    </form>
  );
}
