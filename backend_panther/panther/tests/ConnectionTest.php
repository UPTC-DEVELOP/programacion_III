<?php
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../rest/cxn/Connection.php';
require_once __DIR__ . '/../rest/cxn/LoginMysql.php';

final class ConnectionTest extends TestCase
{
    public function testConnectionInstance(): void
    {
        $instance = Connection::getInstance();
        $this->assertInstanceOf(Connection::class, $instance);
    }

    public function testPDOConnection(): void
    {
        $pdo = Connection::getInstance()->getConnection();
        $this->assertInstanceOf(PDO::class, $pdo);
    }
}
