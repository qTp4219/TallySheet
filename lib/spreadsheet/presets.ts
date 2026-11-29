import {SpreadsheetDoc} from './types';

export function createStarterSheets(): SpreadsheetDoc[] {
  const now = Date.now();
  return [
    {
      id: 'sheet_expenses',
      title: 'Weekly Expenses',
      updatedAt: now,
      columns: [
        {id: 'col_item', name: 'Item', type: 'text'},
        {id: 'col_amount', name: 'Amount', type: 'number'},
      ],
      rows: [
        {
          id: 'row_1',
          cells: {
            col_item: {raw: 'Groceries & Produce'},
            col_amount: {raw: '124.50', style: {numberFormat: 'currency', align: 'right'}},
          },
        },
        {
          id: 'row_2',
          cells: {
            col_item: {raw: 'City Transit Pass'},
            col_amount: {raw: '48.00', style: {numberFormat: 'currency', align: 'right'}},
          },
        },
        {
          id: 'row_3',
          cells: {
            col_item: {raw: 'Morning Coffee & Pastry'},
            col_amount: {raw: '19.50', style: {numberFormat: 'currency', align: 'right'}},
          },
        },
        {
          id: 'row_4',
          cells: {
            col_item: {raw: 'Electric & Fiber Utility'},
            col_amount: {raw: '185.00', style: {numberFormat: 'currency', align: 'right'}},
          },
        },
        {
          id: 'row_5',
          cells: {
            col_item: {raw: 'Total Spend', style: {bold: true}},
            col_amount: {
              raw: '=SUM(B1:B4)',
              style: {
                bold: true,
                numberFormat: 'currency',
                align: 'right',
                textColor: 'teal',
              },
            },
          },
          rowStyle: {bgColor: 'teal'},
        },
      ],
    },
    {
      id: 'sheet_trip',
      title: 'Weekend Trip Split',
      updatedAt: now - 3600_000,
      columns: [
        {id: 'col_desc', name: 'Expense', type: 'text'},
        {id: 'col_qty', name: 'Nights / Qty', type: 'number'},
        {id: 'col_unit', name: 'Rate', type: 'number'},
        {id: 'col_sub', name: 'Subtotal', type: 'number'},
      ],
      rows: [
        {
          id: 't_1',
          cells: {
            col_desc: {raw: 'Cabin Rental'},
            col_qty: {raw: '2', style: {align: 'right'}},
            col_unit: {raw: '165', style: {numberFormat: 'currency', align: 'right'}},
            col_sub: {raw: '=B1*C1', style: {numberFormat: 'currency', align: 'right', bold: true}},
          },
        },
        {
          id: 't_2',
          cells: {
            col_desc: {raw: 'Fuel & Tolls'},
            col_qty: {raw: '1', style: {align: 'right'}},
            col_unit: {raw: '64.50', style: {numberFormat: 'currency', align: 'right'}},
            col_sub: {raw: '=B2*C2', style: {numberFormat: 'currency', align: 'right', bold: true}},
          },
        },
        {
          id: 't_3',
          cells: {
            col_desc: {raw: 'Group Dinner'},
            col_qty: {raw: '3', style: {align: 'right'}},
            col_unit: {raw: '32', style: {numberFormat: 'currency', align: 'right'}},
            col_sub: {raw: '=B3*C3', style: {numberFormat: 'currency', align: 'right', bold: true}},
          },
        },
      ],
    },
  ];
}

export function createBlankSheet(title = 'Untitled Sheet'): SpreadsheetDoc {
  const ts = Date.now();
  return {
    id: `sheet_${ts}`,
    title,
    updatedAt: ts,
    columns: [
      {id: `col_${ts}_a`, name: 'Label', type: 'text'},
      {id: `col_${ts}_b`, name: 'Value', type: 'number'},
    ],
    rows: [
      {
        id: `row_${ts}_1`,
        cells: {},
      },
    ],
  };
}
