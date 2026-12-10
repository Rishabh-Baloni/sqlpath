import type { Table, TableData } from './types';

/** The sample table from the original application. */
export const PLAYGROUND: { tables: Table[]; data: TableData } = {
  tables: [
    {
      name: 'employee',
      columns: [
        { name: 'emp_id', type: 'INTEGER', primaryKey: true },
        { name: 'emp_name', type: 'TEXT' },
        { name: 'department', type: 'TEXT' },
        { name: 'salary', type: 'INTEGER' },
        { name: 'manager_id', type: 'INTEGER' },
      ],
    },
  ],
  data: {
    employee: [
      [1, 'Alice Johnson', 'Engineering', 90000, null],
      [2, 'Bob Smith', 'Engineering', 80000, 1],
      [3, 'Charlie Brown', 'HR', 60000, null],
      [4, 'David Lee', 'Marketing', 75000, null],
      [5, 'Eve White', 'Engineering', 82000, 1],
      [6, 'Frank Green', 'HR', 55000, 3],
      [7, 'Grace Black', 'Marketing', 70000, 4],
      [8, 'Hank Blue', 'Sales', 65000, null],
    ],
  },
};
