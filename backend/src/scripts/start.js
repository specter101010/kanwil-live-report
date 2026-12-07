import app from '../server.js';
import { config } from '../config.js';

app.listen(config.port, () => console.log(`API berjalan di http://localhost:${config.port}`));
