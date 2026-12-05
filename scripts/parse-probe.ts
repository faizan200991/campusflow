import { parseWithFallback } from './server/services/intelligence'
const catalogue = [
  { productId: 'p_nasi', name: 'Nasi Lemak', variantNames: ['Regular', 'Extra Rendang'] },
  { productId: 'p_ayam', name: 'Chicken Rice', variantNames: ['Regular'] },
  { productId: 'p_choc', name: 'Iced Chocolate', variantNames: ['Regular', 'Large'] },
]
const SAMPLE = `1. Customer A - nasi lemak 2 extra sambal

2. Customer B - chicken rice 1

2. Customer C - nasi lemak 3

Customer B: change mine to 2 ya

3. Customer D - choc drink 2 kurang ais

4. Customer E - same as C but 1 only`
const result = parseWithFallback({ messages: SAMPLE, catalogue })
for (const line of result.lines) {
  console.log(JSON.stringify({ alias: line.customerAlias, product: line.productName, qty: line.quantity, cust: line.customization, flags: line.flags, conf: line.confidence }))
}
