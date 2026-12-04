git clone https://github.com/productdevbook/hamur.git
cd hamur && bun install && bun run link
cd ..
bun hamur/packages/hamur/bin/hamur.ts init my-app --framework react
cd my-app
bun add hamur@link:hamur @hamur/adapter-react@link:@hamur/adapter-react
